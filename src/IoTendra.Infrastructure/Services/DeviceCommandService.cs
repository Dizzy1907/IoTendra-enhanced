using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>
    /// Sends a command, waits for the board's report, and is the only writer of actuator state.
    /// Singleton: replies arrive on the MQTT listener and must reach the waiting request.
    /// </summary>
    public class DeviceCommandService : IDeviceCommands
    {
        private static readonly Regex Door = new(@"\bdoor\b|\bentry\b|/door/", RegexOptions.IgnoreCase);
        private static readonly Regex Side = new(@"- (Left|Right)\b", RegexOptions.IgnoreCase);

        private readonly ConcurrentDictionary<string, (string Topic, TaskCompletionSource<bool> Reply)> _waiting = new();
        private readonly IMqttPublisher _publisher;
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<DeviceCommandService> _logger;
        private readonly TimeSpan _replyTimeout;

        public DeviceCommandService(IMqttPublisher publisher, IServiceScopeFactory scopes, IConfiguration configuration, ILogger<DeviceCommandService> logger)
        {
            _publisher = publisher;
            _scopes = scopes;
            _logger = logger;
            _replyTimeout = TimeSpan.FromSeconds(double.TryParse(configuration["Mqtt:ReplyTimeoutSeconds"],
                System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var s) ? s : 5);
        }

        /// <summary>"hall/door/1" whether the stored topic has the home/commands/ prefix or not.</summary>
        public static string DeviceTopic(string topic) =>
            topic.StartsWith("home/commands/", StringComparison.Ordinal) ? topic["home/commands/".Length..] : topic;

        public async Task<CommandResult> SetAsync(Guid deviceId, bool on, CancellationToken cancellationToken = default)
        {
            Device? device;
            Device? otherSide = null;
            using (var scope = _scopes.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
                device = await db.Devices.AsNoTracking().FirstOrDefaultAsync(d => d.Id == deviceId, cancellationToken);
                if (device == null || string.IsNullOrEmpty(device.MqttTopic)) return CommandResult.NotFound;

                // Only one side of a window pair may be open. Same room only: another floor can have the same names.
                if (on && device.Name.Contains("Window", StringComparison.OrdinalIgnoreCase) && Side.IsMatch(device.Name))
                {
                    var otherName = Side.Replace(device.Name, m => m.Groups[1].Value.Equals("Left", StringComparison.OrdinalIgnoreCase) ? "- Right" : "- Left");
                    otherSide = await db.Devices.AsNoTracking().FirstOrDefaultAsync(
                        d => d.Name == otherName && d.SubAccountId == device.SubAccountId && d.IsActive, cancellationToken);
                }
            }

            if (otherSide != null)
            {
                var closed = await SendAsync(otherSide.MqttTopic, false, cancellationToken);
                if (closed != CommandResult.Done) return closed;
            }

            return await SendAsync(device.MqttTopic, on, cancellationToken);
        }

        private async Task<CommandResult> SendAsync(string storedTopic, bool on, CancellationToken cancellationToken)
        {
            var topic = DeviceTopic(storedTopic);
            var id = Guid.NewGuid().ToString("N");
            var reply = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            _waiting[id] = (topic, reply); // before publishing: a fast board can answer at once
            try
            {
                try
                {
                    await _publisher.PublishCommandAsync(topic, on ? "ON" : "OFF", id);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Command to {Topic} was not sent", topic);
                    return CommandResult.NotSent;
                }

                try
                {
                    var reported = await reply.Task.WaitAsync(_replyTimeout, cancellationToken);
                    return reported == on ? CommandResult.Done : CommandResult.Refused;
                }
                catch (TimeoutException)
                {
                    _logger.LogWarning("No reply from {Topic}", topic);
                    return CommandResult.NoReply;
                }
            }
            finally
            {
                _waiting.TryRemove(id, out _);
            }
        }

        public async Task ReportAsync(string deviceTopic, bool on, string? commandId)
        {
            using (var scope = _scopes.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
                var prefixed = "home/commands/" + deviceTopic;
                var devices = await db.Devices
                    .Where(d => d.Type == DeviceType.Actuator && (d.MqttTopic == deviceTopic || d.MqttTopic == prefixed))
                    .ToListAsync();
                if (devices.Count == 0)
                {
                    _logger.LogWarning("State report for unknown device topic {Topic}", deviceTopic);
                    return;
                }
                foreach (var d in devices) d.SetState(on);
                await db.SaveChangesAsync(CancellationToken.None);
            }

            // Saved first, so whoever is waiting reads the new state.
            if (commandId != null && _waiting.TryGetValue(commandId, out var waiting) && waiting.Topic == deviceTopic)
                waiting.Reply.TrySetResult(on);
        }

        /// <summary>Safe to start without awaiting: it logs instead of throwing.</summary>
        public async Task<CommandResult> RunAutomationAsync(Guid deviceId, bool on, string source)
        {
            try
            {
                return await AutomateAsync(deviceId, on, source);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Automation {Source} failed for device {DeviceId}", source, deviceId);
                return CommandResult.NotSent;
            }
        }

        private async Task<CommandResult> AutomateAsync(Guid deviceId, bool on, string source)
        {
            Device? target;
            CommandResult result;
            using (var scope = _scopes.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
                var device = await db.Devices.AsNoTracking().FirstOrDefaultAsync(d => d.Id == deviceId);
                if (device == null) return CommandResult.NotFound;
                target = device;
                // Safety: only a person may unlock a door (ON = unlocked).
                // The chosen kind decides; only old devices without one are guessed from name and address.
                var isDoor = device.SensorType != null
                    ? device.SensorType == "Door"
                    : Door.IsMatch(device.Name) || Door.IsMatch(device.MqttTopic);
                result = on && isDoor
                    ? CommandResult.Blocked
                    : CommandResult.Done;
            }

            if (result == CommandResult.Done) result = await SetAsync(deviceId, on);
            if (result != CommandResult.Done) await AlertAsync(source, Explain(target.Name, result), target);
            return result;
        }

        public static string Explain(string device, CommandResult result) => result switch
        {
            CommandResult.NotSent => $"Couldn't reach home. {device} was not changed.",
            CommandResult.NoReply => $"{device} did not answer.",
            CommandResult.Refused => $"{device} answered but did not change.",
            CommandResult.Blocked => $"{device} stays locked. Only a person can unlock a door.",
            _ => $"{device} could not be changed."
        };

        private async Task AlertAsync(string title, string message, Device device)
        {
            try
            {
                using var scope = _scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<INotificationService>().SendAlarm(title, message, device);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Could not raise alert: {Message}", message);
            }
        }
    }
}
