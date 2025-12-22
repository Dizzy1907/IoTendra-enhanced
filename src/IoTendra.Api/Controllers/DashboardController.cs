using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class DashboardController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;

        public DashboardController(IApplicationDbContext context, ISensorReadingRepository sensorRepository)
        {
            _context = context;
            _sensorRepository = sensorRepository;
        }

        /// <summary>
        /// Dashboard özet bilgileri
        /// </summary>
        [HttpGet("summary")]
        public async Task<ActionResult> GetSummary()
        {
            var totalDevices = await _context.Devices.CountAsync();
            var activeDevices = await _context.Devices.CountAsync(d => d.IsActive);
            
            // Get readings from MongoDB
            var today = DateTime.UtcNow.Date;
            var todayReadings = (await _sensorRepository.GetByTimeRangeAsync(today, DateTime.UtcNow, 10000))
                .Count();
            
            var recentReadingsData = await _sensorRepository.GetByTimeRangeAsync(
                DateTime.UtcNow.AddHours(-24), DateTime.UtcNow, 5);
            
            // Get device names for recent readings
            var deviceIds = recentReadingsData.Select(r => r.DeviceId).Distinct().ToList();
            var devices = await _context.Devices
                .Where(d => deviceIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name);

            var recentReadings = recentReadingsData.Select(r => new {
                DeviceName = devices.GetValueOrDefault(r.DeviceId, "Unknown"),
                r.Value,
                r.Unit,
                r.Timestamp
            }).ToList();

            // Estimate total readings (MongoDB doesn't support CountAsync easily without a filter)
            var totalReadings = (await _sensorRepository.GetByTimeRangeAsync(
                DateTime.UtcNow.AddDays(-365), DateTime.UtcNow, 100000)).Count();

            return Ok(new {
                TotalDevices = totalDevices,
                ActiveDevices = activeDevices,
                TotalReadings = totalReadings,
                TodayReadings = todayReadings,
                RecentReadings = recentReadings
            });
        }

        /// <summary>
        /// Cihaz durumları
        /// </summary>
        [HttpGet("device-status")]
        public async Task<ActionResult> GetDeviceStatus()
        {
            var devices = await _context.Devices.ToListAsync();
            
            var deviceStatus = new List<object>();
            foreach (var d in devices)
            {
                var lastReading = await _sensorRepository.GetLatestByDeviceAsync(d.Id);
                deviceStatus.Add(new {
                    d.Name,
                    d.IsActive,
                    d.LastSeen,
                    LastReading = lastReading != null ? new { 
                        lastReading.Value, 
                        lastReading.Unit, 
                        lastReading.Timestamp 
                    } : null,
                    Status = d.LastSeen > DateTime.UtcNow.AddMinutes(-5) ? "Online" : "Offline"
                });
            }

            return Ok(deviceStatus);
        }

        [HttpGet("notifications")]
        public async Task<ActionResult> GetNotifications()
        {
            // Get latest 10 sensor readings as "notifications" from MongoDB
            var readings = await _sensorRepository.GetByTimeRangeAsync(
                DateTime.UtcNow.AddDays(-1), DateTime.UtcNow, 10);
            
            // Get device names
            var deviceIds = readings.Select(r => r.DeviceId).Distinct().ToList();
            var devices = await _context.Devices
                .Where(d => deviceIds.Contains(d.Id))
                .ToDictionaryAsync(d => d.Id, d => d.Name);

            var result = readings.Select(r => new 
            {
                Id = r.Id.ToString(),
                Title = devices.GetValueOrDefault(r.DeviceId, "Unknown Device"),
                Message = $"Value: {r.Value} {r.Unit}",
                Time = r.Timestamp,
                Type = "info" // Default type
            }).ToList();

            return Ok(result);
        }

        // --- SMART RECOMMENDATIONS ---
        
        // Mock Data Store
        private static List<RecommendationModel> _recommendations = new List<RecommendationModel>
        {
            new RecommendationModel { Id = "rec_blinds", Icon = "🕶️", Title = "Lower blinds in Living", Description = "Sunlight detected", IsActive = false },
            new RecommendationModel { Id = "rec_oven", Icon = "🍳", Title = "Pre-load oven 180°C", Description = "Suggested dinner time", IsActive = false },
            new RecommendationModel { Id = "rec_ev", Icon = "🔋", Title = "Charge EV", Description = "Low battery - Cheaper rate", IsActive = true }
        };

        [HttpGet("recommendations")]
        public ActionResult GetRecommendations()
        {
            return Ok(_recommendations);
        }

        [HttpPost("recommendations/{id}/toggle")]
        public ActionResult ToggleRecommendation(string id, [FromBody] ToggleRequest req)
        {
            var rec = _recommendations.FirstOrDefault(r => r.Id == id);
            if (rec == null) return NotFound();

            rec.IsActive = req.State;
            
            // Here you would trigger actual device logic (e.g. MQTT command)
            // For now we just save state.

            return Ok(new { success = true, newState = rec.IsActive });
        }
    }

    public class RecommendationModel
    {
        public string Id { get; set; } = string.Empty;
        public string Icon { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public bool IsActive { get; set; }
    }

    public class ToggleRequest 
    {
        public bool State { get; set; }
    }
}