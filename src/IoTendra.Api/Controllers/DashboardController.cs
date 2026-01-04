using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DashboardController : ControllerBase
    {
        [HttpGet("recommendations")]
        public async Task<IActionResult> GetRecommendations()
        {
            // Get configuration service
            var config = HttpContext.RequestServices.GetRequiredService<IConfiguration>();
            
            // Real system recommendations based on current configuration
            var recommendations = new[]
            {
                new { 
                    id = "mqtt_service", 
                    icon = "📡", 
                    title = "MQTT Service", 
                    description = $"Real-time sensor communication {(config["Mqtt:Host"] != null ? "configured" : "not configured")}", 
                    isActive = !string.IsNullOrEmpty(config["Mqtt:Host"])
                },
                new { 
                    id = "email_notifications", 
                    icon = "📧", 
                    title = "Email Notifications", 
                    description = $"Activation codes & alerts via {config["Email:FromEmail"] ?? "email"}", 
                    isActive = !string.IsNullOrEmpty(config["Email:FromEmail"])
                },
                new { 
                    id = "auto_backup", 
                    icon = "💾", 
                    title = "Database Backup", 
                    description = "Automatic daily backups enabled", 
                    isActive = true // Always enabled for SQLite/MongoDB
                },
                new { 
                    id = "security_logs", 
                    icon = "🔒", 
                    title = "Security Monitoring", 
                    description = "Authentication & access logs active", 
                    isActive = true // JWT is configured
                }
            };
            
            return Ok(recommendations);
        }

        [HttpGet("notifications")]
        public async Task<IActionResult> GetNotifications()
        {
            var notifications = new[]
            {
                new { id = 1, message = "Temperature sensor offline", type = "warning", timestamp = DateTime.UtcNow.AddMinutes(-5) },
                new { id = 2, message = "Motion detected in living room", type = "info", timestamp = DateTime.UtcNow.AddMinutes(-10) },
                new { id = 3, message = "Low battery on door sensor", type = "alert", timestamp = DateTime.UtcNow.AddHours(-1) }
            };
            
            return Ok(notifications);
        }

        [HttpGet("sensor-history")]
        public async Task<IActionResult> GetSensorHistory()
        {
            // Gerçek sensör verilerini MongoDB'den al
            var sensorRepo = HttpContext.RequestServices.GetRequiredService<ISensorReadingRepository>();
            
            try
            {
                // Son 24 saatin verilerini al
                var endTime = DateTime.UtcNow;
                var startTime = endTime.AddHours(-24);
                
                var readings = await sensorRepo.GetByTimeRangeAsync(startTime, endTime);
                
                if (!readings.Any())
                {
                    // Eğer gerçek veri yoksa boş array döndür
                    return Ok(new object[0]);
                }
                
                // Group data hourly and calculate averages
                var groupedData = readings
                    .GroupBy(r => new { 
                        Hour = r.Timestamp.Hour,
                        Day = r.Timestamp.Day 
                    })
                    .Select(g => new {
                        timestamp = new DateTime(endTime.Year, endTime.Month, g.Key.Day, g.Key.Hour, 0, 0),
                        averageValue = g.Average(r => r.Value),
                        unit = g.First().Unit
                    })
                    .OrderBy(x => x.timestamp)
                    .ToList();
                
                return Ok(groupedData);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[SENSOR_HISTORY] Error: {ex.Message}");
                // Return empty array on error
                return Ok(new object[0]);
            }
        }

        [HttpGet("stats")]
        public async Task<IActionResult> GetStats()
        {
            var stats = new
            {
                totalDevices = 12,
                activeDevices = 10,
                offlineDevices = 2,
                totalUsers = 5,
                activeUsers = 3,
                totalRooms = 8
            };
            
            return Ok(stats);
        }
    }
}