using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    public interface INotificationService
    {
        /// <summary>
        /// Sends an alarm live and stores it, for the people AlarmAudience picks.
        /// device is what the alarm is about; null when unknown.
        /// </summary>
        Task SendAlarm(string ruleName, string message, Device? device);
    }
}
