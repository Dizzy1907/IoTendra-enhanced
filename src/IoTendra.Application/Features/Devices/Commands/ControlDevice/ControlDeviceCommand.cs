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
                if (device.IsActive) device.Deactivate();
                else device.UpdateLastSeen();
                // Note: Logic here is simplified from original service, 
                // but maintains the reactive 'toggle' behavior.
            }
            
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
