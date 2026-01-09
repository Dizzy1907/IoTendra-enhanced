using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System;

namespace IoTendra.Application.Features.Devices.Queries.GetDeviceById
{
    public class GetDeviceByIdQuery : IRequest<DeviceDetailDto?>
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }

        public GetDeviceByIdQuery(Guid id, Guid userId)
        {
            Id = id;
            UserId = userId;
        }
    }

    public class GetDeviceByIdQueryHandler : IRequestHandler<GetDeviceByIdQuery, DeviceDetailDto?>
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly IPermissionService _permissionService;

        public GetDeviceByIdQueryHandler(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            IPermissionService permissionService)
        {
            _context = context;
            _sensorRepository = sensorRepository;
            _permissionService = permissionService;
        }

        public async Task<DeviceDetailDto?> Handle(GetDeviceByIdQuery request, CancellationToken cancellationToken)
        {
            // 1. Get Device
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Id == request.Id, cancellationToken);
            
            if (device == null) return null;

            // 2. Check Permission (Assuming logic: if user can see device list, check if this specific device is allowed)
            // Ideally, we reuse GetAccessibleDeviceIds or checking room access.
            // Simplified: If user didn't have access, they wouldn't see it in the list. 
            // Better: Re-verify access.
            var accessibleIds = await _permissionService.GetAccessibleDeviceIdsAsync(request.UserId);
            if (!accessibleIds.Contains(device.Id)) return null; // Or throw ForbiddenException

            // 3. Get Readings
            var recentReadings = await _sensorRepository.GetByDeviceAsync(request.Id, 10);
            
            // 4. Map
            var dto = new DeviceDetailDto
            {
                Id = device.Id,
                Name = device.Name,
                Type = device.Type.ToString(),
                MqttTopic = device.MqttTopic,
                IsActive = device.IsActive,
                LastSeen = device.LastSeen,
                SerialNumber = device.SerialNumber,
                TenantId = device.TenantId,
                SubAccountId = device.SubAccountId,
                Room = device.Room,
                ReadingCount = 0, // Not needed for detail view usually, or query separately if needed
                RecentReadings = recentReadings.Select(r => new ReadingDto 
                {
                    Value = r.Value,
                    Unit = r.Unit,
                    Timestamp = r.Timestamp
                }).ToList()
            };

            return dto;
        }
    }
}
