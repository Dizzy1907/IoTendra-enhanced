using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System;

namespace IoTendra.Application.Features.Devices.Queries.GetActiveDevices
{
    public class GetActiveDevicesQuery : IRequest<List<DeviceDto>>
    {
        public Guid UserId { get; set; }

        public GetActiveDevicesQuery(Guid userId)
        {
            UserId = userId;
        }
    }

    public class GetActiveDevicesQueryHandler : IRequestHandler<GetActiveDevicesQuery, List<DeviceDto>>
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly IPermissionService _permissionService;

        public GetActiveDevicesQueryHandler(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            IPermissionService permissionService)
        {
            _context = context;
            _sensorRepository = sensorRepository;
            _permissionService = permissionService;
        }

        public async Task<List<DeviceDto>> Handle(GetActiveDevicesQuery request, CancellationToken cancellationToken)
        {
            // 1. Get accessible device IDs
            var accessibleDeviceIds = await _permissionService.GetAccessibleDeviceIdsAsync(request.UserId);

            // 2. Query active devices + filter by permission
            var activeDevices = await _context.Devices
                .Where(d => d.IsActive && accessibleDeviceIds.Contains(d.Id))
                .ToListAsync(cancellationToken);
            
            var result = new List<DeviceDto>();

            foreach (var d in activeDevices)
            {
                var lastReading = await _sensorRepository.GetLatestByDeviceAsync(d.Id);
                
                result.Add(new DeviceDto
                {
                    Id = d.Id,
                    Name = d.Name,
                    Type = d.Type.ToString(),
                    MqttTopic = d.MqttTopic,
                    IsActive = d.IsActive,
                    LastSeen = d.LastSeen,
                    SerialNumber = d.SerialNumber,
                    LastReading = lastReading != null ? new ReadingDto
                    {
                        Value = lastReading.Value,
                        Unit = lastReading.Unit,
                        Timestamp = lastReading.Timestamp
                    } : null
                });
            }

            return result;
        }
    }
}
