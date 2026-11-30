using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.AssignDevice
{
    public class AssignDeviceCommand : IRequest<bool>
    {
        public Guid DeviceId { get; set; }
        public Guid SubAccountId { get; set; }

        public AssignDeviceCommand(Guid deviceId, Guid subAccountId)
        {
            DeviceId = deviceId;
            SubAccountId = subAccountId;
        }
    }

    public class AssignDeviceCommandHandler : IRequestHandler<AssignDeviceCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public AssignDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(AssignDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Id == request.DeviceId, cancellationToken);
            
            if (device == null) return false;

            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == request.SubAccountId, cancellationToken);
            
            if (subAccount == null) return false;

            device.AssignToSubAccount(request.SubAccountId);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
