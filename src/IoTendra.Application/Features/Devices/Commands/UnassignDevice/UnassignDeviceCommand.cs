using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.UnassignDevice
{
    public class UnassignDeviceCommand : IRequest<bool>
    {
        public Guid DeviceId { get; set; }
        public Guid TenantId { get; set; }

        public UnassignDeviceCommand(Guid deviceId, Guid tenantId)
        {
            DeviceId = deviceId;
            TenantId = tenantId;
        }
    }

    public class UnassignDeviceCommandHandler : IRequestHandler<UnassignDeviceCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public UnassignDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(UnassignDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Id == request.DeviceId && d.TenantId == request.TenantId, cancellationToken);
            
            if (device == null) return false;

            device.Unassign();
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
