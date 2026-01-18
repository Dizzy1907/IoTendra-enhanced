using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System;

namespace IoTendra.Application.Features.Devices.Queries.GetDevices
{
    public class GetDevicesQuery : IRequest<List<DeviceDto>>
    {
        public Guid UserId { get; set; }

        public GetDevicesQuery(Guid userId)
        {
            UserId = userId;
        }
    }

    public class GetDevicesQueryHandler : IRequestHandler<GetDevicesQuery, List<DeviceDto>>
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly IPermissionService _permissionService;

        public GetDevicesQueryHandler(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            IPermissionService permissionService)
        {
            _context = context;
            _sensorRepository = sensorRepository;
            _permissionService = permissionService;
        }

        public async Task<List<DeviceDto>> Handle(GetDevicesQuery request, CancellationToken cancellationToken)
        {
            // 1. Get accessible device IDs for this user
            var accessibleDeviceIds = await _permissionService.GetAccessibleDeviceIdsAsync(request.UserId);
            
            // 2. Query devices
            var devices = await _context.Devices
                .Where(d => accessibleDeviceIds.Contains(d.Id))
                .ToListAsync(cancellationToken);
            
            var result = new List<DeviceDto>();

            // 3. Map and Enrich
            foreach (var d in devices)
            {
                var readingCount = await _sensorRepository.CountByDeviceAsync(d.Id);
                
                result.Add(new DeviceDto
                {
                    Id = d.Id,
                    Name = d.Name,
                    Type = d.Type.ToString(),
                    MqttTopic = d.MqttTopic,
                    IsActive = d.IsActive,
                    LastSeen = d.LastSeen,
                    SerialNumber = d.SerialNumber,
                    TenantId = d.TenantId,
                    SubAccountId = d.SubAccountId,
                    Room = d.Room,
                    SensorType = d.SensorType,
                    ReadingCount = readingCount
                });
            }

            return result;
        }
    }
}
