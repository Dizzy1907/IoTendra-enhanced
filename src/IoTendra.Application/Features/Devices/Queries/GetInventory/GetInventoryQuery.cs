using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Queries.GetInventory
{
    public class GetInventoryQuery : IRequest<List<DeviceDto>>
    {
    }

    public class GetInventoryQueryHandler : IRequestHandler<GetInventoryQuery, List<DeviceDto>>
    {
        private readonly IApplicationDbContext _context;

        public GetInventoryQueryHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<DeviceDto>> Handle(GetInventoryQuery request, CancellationToken cancellationToken)
        {
            var devices = await _context.Devices
                .Where(d => d.TenantId == null)
                .ToListAsync(cancellationToken);
            
            return devices.Select(d => new DeviceDto
            {
                Id = d.Id,
                Name = d.Name,
                SerialNumber = d.SerialNumber,
                Type = d.Type.ToString(),
                SensorType = d.SensorType,
                IsActive = d.IsActive,
                MqttTopic = d.MqttTopic
            }).ToList();
        }
    }
}
