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

        public RenameDeviceCommand(Guid deviceId, string newName)
        {
            DeviceId = deviceId;
            NewName = newName;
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

            var wanted = request.NewName.Trim().ToLowerInvariant();
            if (wanted.Length == 0 || await _context.Devices.AnyAsync(d => d.Id != device.Id && d.Name.ToLower() == wanted, cancellationToken))
                return false;

            var oldName = device.Name;
            device.Rename(request.NewName);

            // Update related automation rules to preserve logic
            var relatedRules = await _context.AutomationRules
                .Where(r => r.TriggerDevice == oldName || r.ActionDevice == oldName 
                    || (r.ActionParameters != null && r.ActionParameters.Contains(oldName)))
                .ToListAsync(cancellationToken);

            foreach (var rule in relatedRules)
            {
                rule.UpdateDeviceReference(oldName, request.NewName);
            }

            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
