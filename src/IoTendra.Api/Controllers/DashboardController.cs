using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class DashboardController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public DashboardController(ApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Dashboard özet bilgileri
        /// </summary>
        [HttpGet("summary")]
        public async Task<ActionResult> GetSummary()
        {
            var totalDevices = await _context.Devices.CountAsync();
            var activeDevices = await _context.Devices.CountAsync(d => d.IsActive);
            var totalReadings = await _context.SensorReadings.CountAsync();
            var todayReadings = await _context.SensorReadings
                .CountAsync(r => r.Timestamp.Date == DateTime.Today);

            var recentReadings = await _context.SensorReadings
                .Include(r => r.Device)
                .OrderByDescending(r => r.Timestamp)
                .Take(5)
                .Select(r => new {
                    DeviceName = r.Device.Name,
                    r.Value,
                    r.Unit,
                    r.Timestamp
                })
                .ToListAsync();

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
            var deviceStatus = await _context.Devices
                .Select(d => new {
                    d.Name,
                    d.IsActive,
                    d.LastSeen,
                    LastReading = _context.SensorReadings
                        .Where(r => r.DeviceId == d.Id)
                        .OrderByDescending(r => r.Timestamp)
                        .Select(r => new { r.Value, r.Unit, r.Timestamp })
                        .FirstOrDefault(),
                    Status = d.LastSeen > DateTime.UtcNow.AddMinutes(-5) ? "Online" : "Offline"
                })
                .ToListAsync();

            return Ok(deviceStatus);
        }

        [HttpGet("notifications")]
        public async Task<ActionResult> GetNotifications()
        {
            // Get latest 10 sensor readings as "notifications"
            var readings = await _context.SensorReadings
                .Include(r => r.Device)
                .OrderByDescending(r => r.Timestamp)
                .Take(10)
                .Select(r => new 
                {
                    Id = r.Id.ToString(),
                    Title = r.Device.Name ?? "Unknown Device",
                    Message = $"Value: {r.Value} {r.Unit}",
                    Time = r.Timestamp,
                    Type = "info" // Default type
                })
                .ToListAsync();

            return Ok(readings);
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
        public string Id { get; set; }
        public string Icon { get; set; }
        public string Title { get; set; }
        public string Description { get; set; }
        public bool IsActive { get; set; }
    }

    public class ToggleRequest 
    {
        public bool State { get; set; }
    }
}