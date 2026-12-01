using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Api.Hubs;
using IoTendra.Application.Common;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Services
{
    public class SignalRNotificationService : INotificationService
    {
        private readonly IHubContext<IotHub> _hubContext;
        private readonly IAuditLogRepository _auditLog;
        private readonly IApplicationDbContext _context;

        public SignalRNotificationService(
            IHubContext<IotHub> hubContext,
            IAuditLogRepository auditLog,
            IApplicationDbContext context)
        {
            _hubContext = hubContext;
            _auditLog = auditLog;
            _context = context;
        }

        public async Task SendAlarm(string ruleName, string message, Device? device)
        {
            var users = await _context.Users.Include(u => u.UserRole)
                .Where(u => u.State == UserState.Active)
                .ToListAsync();
            var recipients = users.Where(u => AlarmAudience.CanReceive(u, device)).Select(u => u.Id.ToString()).ToList();

            await _hubContext.Clients.Users(recipients).SendAsync("ReceiveAlarm", new { ruleName, message });

            // One copy each, so reading or clearing affects only that person. Kept so it survives a page refresh.
            foreach (var userId in recipients)
            {
                _context.Notifications.Add(new Notification
                {
                    Id = Guid.NewGuid().ToString(),
                    UserId = userId,
                    Title = ruleName,
                    Message = message,
                    Type = "alert",
                    CreatedAt = DateTime.UtcNow,
                    IsRead = false
                });
            }
            await _context.SaveChangesAsync(default);

            await _auditLog.InsertAsync(new AuditLog(
                "System",
                "ALARM_TRIGGERED",
                "System",
                $"Alarm: {ruleName} - {message}"
            ));
        }
    }
}