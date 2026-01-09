using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.RenameDevice
{
    public class RenameDeviceCommand : IRequest<bool>
    {
        public Guid DeviceId { get; set; }
        public string NewName { get; set; } = string.Empty;
        public Guid? TenantId { get; set; }

        public RenameDeviceCommand(Guid deviceId, string newName, Guid? tenantId)
        {
            DeviceId = deviceId;
            NewName = newName;
            TenantId = tenantId;
        }
    }

    public class RenameDeviceCommandHandler : IRequestHandler<RenameDeviceCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public RenameDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(RenameDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == request.DeviceId, cancellationToken);
            if (device == null) return false;

            // If device is claimed, verify tenant ownership
            if (device.TenantId != null && device.TenantId != request.TenantId)
                return false;

            var oldName = device.Name;
            device.Rename(request.NewName);

            // Update related automation rules to preserve logic (only for claimed devices)
            if (device.TenantId != null)
            {
                var relatedRules = await _context.AutomationRules
                    .Where(r => r.TriggerDevice == oldName || r.ActionDevice == oldName 
                        || (r.ActionParameters != null && r.ActionParameters.Contains(oldName)))
                    .ToListAsync(cancellationToken);

                foreach (var rule in relatedRules)
                {
                    rule.UpdateDeviceReference(oldName, request.NewName);
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
