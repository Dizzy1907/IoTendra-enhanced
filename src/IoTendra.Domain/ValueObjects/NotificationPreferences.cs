namespace IoTendra.Domain.ValueObjects
{
    public class NotificationPreferences
    {
        // Email notification settings
        public bool EmailEnabled { get; set; } = true;
        public bool EmailOnAlert { get; set; } = true;
        public bool EmailOnWarning { get; set; } = false;
        public bool EmailOnInfo { get; set; } = false;

        // SMS notification settings
        public bool SmsEnabled { get; set; } = false;
        public bool SmsOnAlert { get; set; } = true;
        public bool SmsOnWarning { get; set; } = false;
        public bool SmsOnInfo { get; set; } = false;

        // Web Push notification settings
        public bool WebPushEnabled { get; set; } = true;
        public bool WebPushOnAlert { get; set; } = true;
        public bool WebPushOnWarning { get; set; } = true;
        public bool WebPushOnInfo { get; set; } = false;

        public static NotificationPreferences Default => new NotificationPreferences();

        public bool ShouldSendEmail(string notificationType)
        {
            if (!EmailEnabled) return false;
            return notificationType.ToLower() switch
            {
                "alert" => EmailOnAlert,
                "warning" => EmailOnWarning,
                "info" => EmailOnInfo,
                _ => EmailOnAlert
            };
        }

        public bool ShouldSendSms(string notificationType)
        {
            if (!SmsEnabled) return false;
            return notificationType.ToLower() switch
            {
                "alert" => SmsOnAlert,
                "warning" => SmsOnWarning,
                "info" => SmsOnInfo,
                _ => SmsOnAlert
            };
        }

        public bool ShouldSendWebPush(string notificationType)
        {
            if (!WebPushEnabled) return false;
            return notificationType.ToLower() switch
            {
                "alert" => WebPushOnAlert,
                "warning" => WebPushOnWarning,
                "info" => WebPushOnInfo,
                _ => WebPushOnAlert
            };
        }
    }
}
