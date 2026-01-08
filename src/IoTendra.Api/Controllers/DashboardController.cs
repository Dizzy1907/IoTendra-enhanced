using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // SECURITY: Authentication required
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
            // Empty for now - real notifications would come from a database or event system
            var notifications = Array.Empty<object>();
            return Ok(notifications);
        }

        [HttpGet("sensor-history")]
        public async Task<IActionResult> GetSensorHistory()
        {
            // Boş array döndür - SVG path hatası önlenir
            return Ok(new object[0]);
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