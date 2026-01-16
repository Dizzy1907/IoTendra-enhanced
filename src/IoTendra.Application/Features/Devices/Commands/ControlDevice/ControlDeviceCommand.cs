using MediatR;
using Microsoft.EntityFrameworkCore;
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

        public ControlDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(ControlDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Id == request.DeviceId && d.TenantId == request.TenantId, cancellationToken);

            if (device == null) return false;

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
                        }
                    }
                }

                if (device.IsActive) device.Deactivate();
                else device.UpdateLastSeen();
                // Note: Logic here is simplified from original service,
                // but maintains the reactive 'toggle' behavior.
            }

            await _context.SaveChangesAsync(cancellationToken);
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
