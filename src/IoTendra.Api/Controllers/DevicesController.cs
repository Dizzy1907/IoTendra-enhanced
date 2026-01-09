using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class DevicesController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;

        public DevicesController(IApplicationDbContext context, ISensorReadingRepository sensorRepository)
        {
            _context = context;
            _sensorRepository = sensorRepository;
        }

        /// <summary>
        /// Tüm cihazları getir (filtered by user permissions)
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> GetAll()
        {
            // Get current user and check permissions
            var userId = Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? Guid.Empty.ToString());
            var permissionService = HttpContext.RequestServices.GetRequiredService<IPermissionService>();
            
            // Get accessible device IDs for this user
            var accessibleDeviceIds = await permissionService.GetAccessibleDeviceIdsAsync(userId);
            
            var devices = await _context.Devices
                .Where(d => accessibleDeviceIds.Contains(d.Id))
                .ToListAsync();
            
            var result = new List<object>();
            foreach (var d in devices)
            {
                var readingCount = await _sensorRepository.CountByDeviceAsync(d.Id);
                result.Add(new {
                    d.Id,
                    d.Name,
                    d.Type,
                    d.MqttTopic,
                    d.IsActive,
                    d.LastSeen,
                    d.SerialNumber,
                    d.TenantId,
                    d.SubAccountId,
                    d.Room,
                    ReadingCount = readingCount
                });
            }

            return Ok(result);
        }

        /// <summary>
        /// Aktif cihazları getir
        /// </summary>
        [HttpGet("active")]
        public async Task<ActionResult> GetActive()
        {
            var activeDevices = await _context.Devices
                .Where(d => d.IsActive)
                .ToListAsync();
            
            var result = new List<object>();
            foreach (var d in activeDevices)
            {
                var lastReading = await _sensorRepository.GetLatestByDeviceAsync(d.Id);
                result.Add(new {
                    d.Id,
                    d.Name,
                    d.Type,
                    d.LastSeen,
                    d.SerialNumber,
                    LastReading = lastReading != null ? new { 
                        lastReading.Value, 
                        lastReading.Unit, 
                        lastReading.Timestamp 
                    } : null
                });
            }

            return Ok(result);
        }

        /// <summary>
        /// Cihaz detayını getir
        /// </summary>
        [HttpGet("{id}")]
        public async Task<ActionResult> GetById(Guid id)
        {
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Id == id);

            if (device == null)
                return NotFound();

            var recentReadings = await _sensorRepository.GetByDeviceAsync(id, 10);

            return Ok(new {
                device.Id,
                device.Name,
                device.Type,
                device.MqttTopic,
                device.IsActive,
                device.LastSeen,
                device.SerialNumber,
                device.TenantId,
                device.SubAccountId,
                device.Room,
                RecentReadings = recentReadings.Select(r => new { 
                    r.Value, 
                    r.Unit, 
                    r.Timestamp 
                }).ToList()
            });
        }
    }
}