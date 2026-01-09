using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.ClaimDevice
{
    public class ClaimDeviceCommand : IRequest<bool>
    {
        public string SerialNumber { get; set; } = string.Empty;
        public Guid TenantId { get; set; }

        public ClaimDeviceCommand(string serialNumber, Guid tenantId)
        {
            SerialNumber = serialNumber;
            TenantId = tenantId;
        }
    }

    public class ClaimDeviceCommandHandler : IRequestHandler<ClaimDeviceCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public ClaimDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(ClaimDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.SerialNumber == request.SerialNumber, cancellationToken);
            
            if (device == null || device.TenantId != null) return false;

            device.Claim(request.TenantId);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
