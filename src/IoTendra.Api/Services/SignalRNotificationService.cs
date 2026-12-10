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

        public Task SendAlarm(string ruleName, string message, Device? device) =>
            DeliverAsync(ruleName, message, user => AlarmAudience.CanReceive(user, device));

        public Task SendSafetyAlarm(string title, string message, Device device, bool remember) =>
            DeliverAsync(title, message, user => user.UserRole != null, remember);

        private async Task DeliverAsync(string ruleName, string message, Func<User, bool> receives, bool remember = true)
        {
            var users = await _context.Users.Include(u => u.UserRole)
                .Where(u => u.State == UserState.Active)
                .ToListAsync();
            var recipients = users.Where(receives).Select(u => u.Id.ToString()).ToList();

            await _hubContext.Clients.Users(recipients).SendAsync("ReceiveAlarm", new { ruleName, message });

            // One copy each, so reading or clearing affects only that person. Kept so it survives a page refresh.
            foreach (var userId in remember ? recipients : new List<string>())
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

            // Not awaited: the activity log is in MongoDB, and a slow or dead one must not delay alarms.
            _ = LogAsync($"Alarm: {ruleName} - {message}");
        }

        private async Task LogAsync(string details)
        {
            try
            {
                await _auditLog.InsertAsync(new AuditLog("System", "ALARM_TRIGGERED", "System", details));
            }
            catch (Exception ex)
            {
                Serilog.Log.Warning("Alarm was not written to the activity log: {Error}", ex.Message);
            }
        }
    }
}