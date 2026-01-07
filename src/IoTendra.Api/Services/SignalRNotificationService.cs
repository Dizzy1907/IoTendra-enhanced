using Microsoft.AspNetCore.SignalR;
using IoTendra.Api.Hubs;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Api.Services
{
    public class SignalRNotificationService : INotificationService
    {
        private readonly IHubContext<IotHub> _hubContext;
        private readonly IAuditLogRepository _auditLog;

        public SignalRNotificationService(IHubContext<IotHub> hubContext, IAuditLogRepository auditLog)
        {
            _hubContext = hubContext;
            _auditLog = auditLog;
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

            await _auditLog.InsertAsync(new IoTendra.Domain.Entities.AuditLog(
                "System", 
                "ALARM_TRIGGERED", 
                "System", 
                $"Alarm: {ruleName} - {message}"
            ));
        }
    }
}