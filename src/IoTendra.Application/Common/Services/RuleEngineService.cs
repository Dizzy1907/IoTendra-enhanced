using System.Linq.Dynamic.Core;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Services
{
    public class RuleEngineService
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly ILogger<RuleEngineService> _logger;
        private readonly INotificationService _notifier;
        private readonly AlertSender _sender;
        private readonly IMqttPublisher _mqttPublisher;
        private readonly IDeviceCommands _devices;

        public RuleEngineService(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            ILogger<RuleEngineService> logger,
            INotificationService notifier,
            IEmailService emailService,
            ISmsService smsService,
            IMqttPublisher mqttPublisher,
            IDeviceCommands devices)
        {
            _devices = devices;
            _context = context;
            _sensorRepository = sensorRepository;
            _logger = logger;
            _notifier = notifier;
            _sender = new AlertSender(context, emailService, smsService, logger);
            _mqttPublisher = mqttPublisher;
        }

        // Static because the engine itself is created for every message.
        public static readonly SafetyAlarmThrottle SafetyThrottle = new();
        // When a rule last acted without being able to see the earlier reading (readings database down).
        private static readonly System.Collections.Concurrent.ConcurrentDictionary<Guid, DateTime> BlindActs = new();
        private static readonly System.Collections.Concurrent.ConcurrentDictionary<Guid, DateTime> Jumps = new();
        // A value that flickers around a limit must not send a new message each time.
        private static readonly TimeSpan AlertGap = TimeSpan.FromMinutes(1);
        private static readonly TimeSpan JumpGap = TimeSpan.FromMinutes(5);

        public async Task EvaluateRulesAsync(string deviceName, double currentValue, CancellationToken cancellationToken, bool alreadyAlarmed = false)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Name == deviceName, cancellationToken);

            // The reading before this one: rules act when a condition becomes true, and jumps are measured from it.
            double? previous = null;
            var previousReadable = true;
            if (device != null)
            {
                try
                {
                    var recent = await _sensorRepository.GetByDeviceAsync(device.Id, 2, cancellationToken);
                    previous = recent.Skip(1).FirstOrDefault()?.Value; // newest first; [0] is this reading
                }
                catch (Exception ex)
                {
                    previousReadable = false;
                    _logger.LogWarning("Earlier readings of {DeviceName} not available: {Error}", deviceName, ex.Message);
                }
            }

            var room = device?.SubAccountId is Guid roomId
                ? await _context.SubAccounts.Where(r => r.Id == roomId).Select(r => r.Name).FirstOrDefaultAsync(cancellationToken)
                : null;

            // 1. Check for anomalies (sudden jumps)
            if (device != null && previous is double last)
            {
                try
                {
                    await CheckAnomaliesAsync(device, room, last, currentValue);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning("Anomaly check failed for {DeviceName}: {Error}", deviceName, ex.Message);
                }
            }

            // 2. The active rules that watch this device
            var rules = await _context.AutomationRules
                .Where(r => r.TriggerDevice == deviceName
                            && r.IsActive
                            && !r.Condition.Contains("NoData")
                            && !r.Condition.Contains("Spike")) // older rules: nothing evaluates these; the unusual-activity alert covers jumps
                .ToListAsync(cancellationToken);

            foreach (var rule in rules)
            {
                try
                {
                    var now = DateTime.UtcNow;
                    if (rule.CooldownSeconds > 0 && rule.LastTriggeredAt is DateTime fired && (now - fired).TotalSeconds < rule.CooldownSeconds)
                        continue;

                    // Turns the rule text ("Value > 25") into code that can run.
                    var p = Expression.Parameter(typeof(double), "Value");
                    var e = DynamicExpressionParser.ParseLambda(new[] { p }, null, rule.Condition);
                    var compiledRule = (Func<double, bool>)e.Compile();

                    var blind = BlindActs.TryGetValue(rule.Id, out var at) ? at : (DateTime?)null;
                    // A new or changed rule has never fired: what was true before it existed does not count.
                    var before = rule.LastTriggeredAt == null ? null : previous;
                    if (!RuleActions.ShouldFire(compiledRule, currentValue, before, previousReadable, blind, now)) continue;
                    if (!previousReadable) BlindActs[rule.Id] = now;

                    var turnOn = RuleActions.Wanted(rule.Action);
                    var justAlerted = turnOn == null && rule.LastTriggeredAt is DateTime recentAlert && now - recentAlert < AlertGap;
                    if (justAlerted) continue;

                    rule.MarkAsTriggered();
                    await _context.SaveChangesAsync(cancellationToken);

                    if (turnOn is bool on && device != null)
                    {
                        var target = await _context.Devices
                            .FirstOrDefaultAsync(d => d.Name == rule.ActionDevice, cancellationToken);
                        if (target == null)
                            _logger.LogWarning("Rule {Rule}: device {Device} not found", rule.Name, rule.ActionDevice);
                        else
                            // Not awaited: rules run inside the MQTT listener, which must stay free to receive the reply.
                            _ = _devices.RunAutomationAsync(target.Id, on, rule.Name);
                    }

                    // A smoke or leak alarm is already on its way; a rule on that sensor must not send a second one.
                    // The buzzer is for smoke and leak only (RaiseSafetyAlarmAsync).
                    var methods = NotificationMethods(rule);
                    if (turnOn == null) methods.Add("web"); // a "notify me" rule always shows in the app
                    if (alreadyAlarmed || methods.Count == 0) continue;

                    var message = AlertMessages.ForRule(rule.Name, device?.SensorType, rule.TriggerDevice, currentValue, room);
                    _logger.LogWarning("ALARM! Rule Triggered: {RuleName} | Device: {DeviceName} | Type: {SensorType} | Value: {Value} | Condition: {Condition}",
                        rule.Name, deviceName, device?.SensorType, currentValue, rule.Condition);

                    if (methods.Contains("web")) await _notifier.SendAlarm(rule.Name, message, device);
                    await _sender.SendAsync(device, rule.Name, message, currentValue, methods, cancellationToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError("Rule Error ({RuleName}): {Error}", rule.Name, ex.Message);
                }
            }
        }

        private List<string> NotificationMethods(AutomationRule rule)
        {
            try
            {
                if (!string.IsNullOrEmpty(rule.ActionParameters))
                {
                    var parameters = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>(rule.ActionParameters);
                    if (parameters != null && parameters.TryGetValue("notificationMethods", out var list) && list.ValueKind == System.Text.Json.JsonValueKind.Array)
                        return list.EnumerateArray().Select(m => m.GetString()?.ToLower() ?? "").ToList();
                }
                return new List<string>();
            }
            catch (Exception ex)
            {
                _logger.LogWarning("Failed to parse notification methods for rule {RuleName}: {Error}", rule.Name, ex.Message);
                return new List<string> { "email", "sms", "web" }; // when unsure, tell too much rather than nothing
            }
        }

        /// <summary>Email and text to every active user about a silent safety sensor (the popup and bell are sent separately).</summary>
        public Task SendOfflineToEveryoneAsync(Device device, string message, CancellationToken cancellationToken) =>
            _sender.SendAsync(device, "Sensor offline", message, 0, new List<string> { "email", "sms" }, cancellationToken, everyone: true);

        /// <summary>Smoke and water leak always alarm, with or without a rule. Never throws.</summary>
        public async Task RaiseSafetyAlarmAsync(Device device, double value, string kind, CancellationToken cancellationToken)
        {
            if (!SafetyThrottle.ShouldRaise(device.Id, value > 0, DateTime.UtcNow)) return;

            // Each step on its own: a failing one must not stop the others. The buzzer needs the least, so it goes first.
            await Attempt("buzzer", () => _mqttPublisher.PublishAlertAsync(true));

            var smoke = kind == "Smoke";
            var title = smoke ? "Smoke alarm" : "Water leak alarm";
            string? room = null;
            await Attempt("room name", async () => room = await _context.SubAccounts.Where(r => r.Id == device.SubAccountId)
                .Select(r => r.Name).FirstOrDefaultAsync(cancellationToken));
            var message = $"{(smoke ? "Smoke" : "Water leak")} detected by {device.Name}{(room == null ? "" : $" in {room}")}. Check now.";
            _logger.LogWarning("SAFETY ALARM: {Message}", message);

            // Popup and buzzer repeat every 5 minutes; the bell list, email and text only for a new event and then every 30 minutes.
            var full = SafetyThrottle.FullAlertDue(device.Id, DateTime.UtcNow);
            if (!await Attempt("live alarm", () => _notifier.SendSafetyAlarm(title, message, device, full)))
                SafetyThrottle.Failed(device.Id, DateTime.UtcNow);
            else if (!full) return;
            await Attempt("email and text", () => _sender.SendAsync(device, title, message, value,
                new List<string> { "email", "sms" }, cancellationToken, everyone: true));

            async Task<bool> Attempt(string what, Func<Task> step)
            {
                try
                {
                    await step();
                    return true;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Safety alarm: {Step} failed", what);
                    return false;
                }
            }
        }

        // In the app only: a lamp being switched is a "jump" for a light sensor, and must not send mail.
        private async Task CheckAnomaliesAsync(Device device, string? room, double lastValue, double currentValue)
        {
            // Skip anomaly detection for binary sensors (motion, smoke, door, etc.)
            var binarySensorTypes = new[] { "motion", "smoke", "door", "waterleak", "water", "leak" };
            if (binarySensorTypes.Contains(device.SensorType?.ToLower())) return;

            var jump = Math.Abs(currentValue - lastValue);
            if (jump <= GetAnomalyThreshold(device.SensorType)) return;

            var now = DateTime.UtcNow;
            if (Jumps.TryGetValue(device.Id, out var told) && now - told < JumpGap) return;
            Jumps[device.Id] = now;

            var message = AlertMessages.ForJump(device.SensorType, device.Name, room, lastValue, currentValue, jump);
            _logger.LogWarning("ANOMALY DETECTED! Device: {DeviceName} | Type: {SensorType} | Jump: {Jump:F2} | Last: {Last} | Current: {Current}",
                device.Name, device.SensorType, jump, lastValue, currentValue);
            await _notifier.SendAlarm("Unusual Activity", message, device);
        }

        private static double GetAnomalyThreshold(string? sensorType)
        {
            return sensorType?.ToLower() switch
            {
                "temperature" or "temp" => 5.0,     // 5°C jump is unusual
                "humidity" => 15.0,                  // 15% humidity jump
                "co2" or "carbondioxide" => 200.0,  // 200 ppm jump
                "light" or "lux" => 500.0,          // 500 lux jump
                "distance" => 50.0,                  // 50cm jump
                _ => 10.0                            // Default threshold
            };
        }
    }
}