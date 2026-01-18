using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class NotificationController : ControllerBase
    {
        private readonly IApplicationDbContext _context;

        public NotificationController(IApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetNotifications()
        {
            var notifications = await _context.Notifications
                .Where(n => !n.IsRead)
                .OrderByDescending(n => n.CreatedAt)
                .Take(50)
                .ToListAsync();

            return Ok(notifications.Select(n => new
            {
                n.Id,
                n.Title,
                n.Message,
                Time = FormatTime(n.CreatedAt),
                n.Type
            }));
        }

        public class MarkReadRequest
        {
            public string NotificationId { get; set; } = string.Empty;
        }

        [HttpPost("mark-read")]
        public async Task<IActionResult> MarkAsRead([FromBody] MarkReadRequest request)
        {
            var notification = await _context.Notifications.FindAsync(request.NotificationId);
            if (notification == null) return NotFound();

            notification.IsRead = true;
            await _context.SaveChangesAsync(default);
            return Ok();
        }

        [HttpPost("clear-all")]
        public async Task<IActionResult> ClearAll()
        {
            var notifications = await _context.Notifications
                .Where(n => !n.IsRead)
                .ToListAsync();

            foreach (var n in notifications)
            {
                n.IsRead = true;
            }

            await _context.SaveChangesAsync(default);
            return Ok();
        }

        private string FormatTime(DateTime createdAt)
        {
            var diff = DateTime.UtcNow - createdAt;
            if (diff.TotalMinutes < 1) return "Now";
            if (diff.TotalMinutes < 60) return $"{(int)diff.TotalMinutes}m ago";
            if (diff.TotalHours < 24) return $"{(int)diff.TotalHours}h ago";
            return createdAt.ToString("MMM dd");
        }
    }
}
