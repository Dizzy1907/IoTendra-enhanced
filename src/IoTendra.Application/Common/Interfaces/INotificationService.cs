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

        /// <summary>Smoke or water leak: every user gets it, whatever the device is set as.</summary>
        /// <summary>Pops up for everyone at once. remember: also keep it in the notification list (not for a repeat of the same alarm).</summary>
        Task SendSafetyAlarm(string title, string message, Device device, bool remember);
    }
}
