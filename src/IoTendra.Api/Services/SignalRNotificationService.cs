using Microsoft.AspNetCore.SignalR;
using IoTendra.Api.Hubs;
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

        public async Task SendSensorUpdate(string deviceName, double value, string unit)
        {
            // Frontend'de "ReceiveSensorData" fonksiyonunu tetikler
            await _hubContext.Clients.All.SendAsync("ReceiveSensorData", new { deviceName, value, unit });
        }

        public async Task SendAlarm(string ruleName, string message)
        {
            // Frontend'de "ReceiveAlarm" fonksiyonunu tetikler
            await _hubContext.Clients.All.SendAsync("ReceiveAlarm", new { ruleName, message });

            // Persist notification to database so it survives page refresh
            var notification = new Notification
            {
                Id = Guid.NewGuid().ToString(),
                UserId = "system", // System-wide notification
                Title = ruleName,
                Message = message,
                Type = "alert",
                CreatedAt = DateTime.UtcNow,
                IsRead = false
            };

            _context.Notifications.Add(notification);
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