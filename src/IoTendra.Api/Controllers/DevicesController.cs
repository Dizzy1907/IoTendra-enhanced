using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class DevicesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public DevicesController(ApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Tüm cihazları getir
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> GetAll()
        {
            var devices = await _context.Devices
                .Select(d => new {
                    d.Id,
                    d.Name,
                    d.Type,
                    d.MqttTopic,
                    d.IsActive,
                    d.LastSeen,
                    ReadingCount = _context.SensorReadings.Count(r => r.DeviceId == d.Id)
                })
                .ToListAsync();

            return Ok(devices);
        }

        /// <summary>
        /// Aktif cihazları getir
        /// </summary>
        [HttpGet("active")]
        public async Task<ActionResult> GetActive()
        {
            var activeDevices = await _context.Devices
                .Where(d => d.IsActive)
                .Select(d => new {
                    d.Id,
                    d.Name,
                    d.Type,
                    d.LastSeen,
                    LastReading = _context.SensorReadings
                        .Where(r => r.DeviceId == d.Id)
                        .OrderByDescending(r => r.Timestamp)
                        .Select(r => new { r.Value, r.Unit, r.Timestamp })
                        .FirstOrDefault()
                })
                .ToListAsync();

            return Ok(activeDevices);
        }

        /// <summary>
        /// Cihaz detayını getir
        /// </summary>
        [HttpGet("{id}")]
        public async Task<ActionResult> GetById(Guid id)
        {
            var device = await _context.Devices
                .Where(d => d.Id == id)
                .Select(d => new {
                    d.Id,
                    d.Name,
                    d.Type,
                    d.MqttTopic,
                    d.IsActive,
                    d.LastSeen,
                    RecentReadings = _context.SensorReadings
                        .Where(r => r.DeviceId == d.Id)
                        .OrderByDescending(r => r.Timestamp)
                        .Take(10)
                        .Select(r => new { r.Value, r.Unit, r.Timestamp })
                        .ToList()
                })
                .FirstOrDefaultAsync();

            if (device == null)
                return NotFound();

            return Ok(device);
        }
    }
}