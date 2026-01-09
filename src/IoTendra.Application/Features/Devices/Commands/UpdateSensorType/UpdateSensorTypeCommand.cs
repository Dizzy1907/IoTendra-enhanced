using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.UpdateSensorType
{
    public class UpdateSensorTypeCommand : IRequest<bool>
    {
        public Guid DeviceId { get; set; }
        public string? SensorType { get; set; }
        public Guid? TenantId { get; set; }

        public UpdateSensorTypeCommand(Guid deviceId, string? sensorType, Guid? tenantId)
        {
            DeviceId = deviceId;
            SensorType = sensorType;
            TenantId = tenantId;
        }
    }

    public class UpdateSensorTypeCommandHandler : IRequestHandler<UpdateSensorTypeCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public UpdateSensorTypeCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(UpdateSensorTypeCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == request.DeviceId, cancellationToken);
            if (device == null) return false;

            // If device is claimed, verify tenant ownership
            if (device.TenantId != null && device.TenantId != request.TenantId)
                return false;

            device.UpdateSensorType(request.SensorType);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
