using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.ControlDevice
{
    public class ControlDeviceCommand : IRequest<bool>
    {
        public Guid DeviceId { get; set; }
        public string Command { get; set; } = string.Empty;
        public object? Value { get; set; }
        public Guid TenantId { get; set; }

        public ControlDeviceCommand(Guid deviceId, string command, object? value, Guid tenantId)
        {
            DeviceId = deviceId;
            Command = command;
            Value = value;
            TenantId = tenantId;
        }
    }

    public class ControlDeviceCommandHandler : IRequestHandler<ControlDeviceCommand, bool>
    {
        private readonly IApplicationDbContext _context;
        private readonly IMqttPublisher _mqttPublisher;
        private readonly ILogger<ControlDeviceCommandHandler> _logger;

        public ControlDeviceCommandHandler(
            IApplicationDbContext context,
            IMqttPublisher mqttPublisher,
            ILogger<ControlDeviceCommandHandler> logger)
        {
            _context = context;
            _mqttPublisher = mqttPublisher;
            _logger = logger;
        }

        public async Task<bool> Handle(ControlDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Id == request.DeviceId && d.TenantId == request.TenantId, cancellationToken);

            if (device == null) return false;

            bool newState = false;

            if (request.Command == "toggle")
            {
                // Auto-close pair window when opening one side
                if (!device.IsActive && IsWindowDevice(device.Name))
                {
                    var pairWindowName = GetPairWindowName(device.Name);
                    if (!string.IsNullOrEmpty(pairWindowName))
                    {
                        var pairWindow = await _context.Devices
                            .FirstOrDefaultAsync(d => d.Name == pairWindowName && d.TenantId == request.TenantId, cancellationToken);

                        if (pairWindow != null && pairWindow.IsActive)
                        {
                            // Automatically close the pair window
                            pairWindow.Deactivate();

                            // Also send MQTT command to close the pair window
                            if (!string.IsNullOrEmpty(pairWindow.MqttTopic))
                            {
                                await _mqttPublisher.PublishCommandAsync(pairWindow.MqttTopic, "OFF", null);
                            }
                        }
                    }
                }

                if (device.IsActive)
                {
                    device.Deactivate();
                    newState = false;
                }
                else
                {
                    device.UpdateLastSeen();
                    newState = true;
                }
            }

            await _context.SaveChangesAsync(cancellationToken);

            // Publish MQTT command to physical device (Arduino/ESP32)
            if (!string.IsNullOrEmpty(device.MqttTopic))
            {
                try
                {
                    var mqttCommand = newState ? "ON" : "OFF";
                    await _mqttPublisher.PublishCommandAsync(device.MqttTopic, mqttCommand, request.Value);
                    _logger.LogInformation("Sent MQTT command {Command} to device {DeviceName} on topic {Topic}",
                        mqttCommand, device.Name, device.MqttTopic);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to send MQTT command to device {DeviceName}", device.Name);
                    // Don't fail the operation if MQTT fails - database state is already updated
                }
            }

            return true;
        }

        private bool IsWindowDevice(string deviceName)
        {
            return deviceName.Contains("Window", StringComparison.OrdinalIgnoreCase);
        }

        private string? GetPairWindowName(string deviceName)
        {
            // Kitchen Window 1 - Left <-> Kitchen Window 1 - Right
            // Kitchen Window 2 - Left <-> Kitchen Window 2 - Right
            // Kitchen Window 3 - Left <-> Kitchen Window 3 - Right
            if (deviceName.Contains("- Left", StringComparison.OrdinalIgnoreCase))
            {
                return deviceName.Replace("- Left", "- Right", StringComparison.OrdinalIgnoreCase);
            }
            else if (deviceName.Contains("- Right", StringComparison.OrdinalIgnoreCase))
            {
                return deviceName.Replace("- Right", "- Left", StringComparison.OrdinalIgnoreCase);
            }
            return null;
        }
    }
}
