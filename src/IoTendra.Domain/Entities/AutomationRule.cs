using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class AutomationRule : BaseEntity
    {
        public string Name { get; private set; }
        public RuleType Type { get; private set; }        // Sensor, Time, Scene, etc.
        public string? TriggerDevice { get; private set; } // Sensor that triggers: "LightSensor"
        public string Condition { get; private set; }     // Condition: "Value < 250" or "temp > 25 AND humidity > 60"
        public ConditionLogic ConditionLogic { get; private set; } // AND or OR for multiple conditions
        public string ActionDevice { get; private set; }  // Device to control: "BedroomLight"
        public string Action { get; private set; }        // Action: "turn_on", "turn_off", "set_brightness"
        public string ActionParameters { get; private set; } // JSON: {"brightness": 80, "temperature": 22}
        public string? CronExpression { get; private set; } // For time-based rules: "0 7 * * *" (7 AM daily)
        public int CooldownSeconds { get; private set; }  // Prevent rapid re-triggering
        public DateTime? LastTriggeredAt { get; private set; }
        public bool IsActive { get; private set; }
        public bool IsSystemRule { get; private set; }    // System-managed health check rules
        
        // Motion detection notification throttling
        public DateTime? AlertStartedAt { get; private set; }      // When continuous alert started 
        public int AlertTriggerCount { get; private set; }         // Number of times triggered in current alert session
        public DateTime? LastSmsEmailSentAt { get; private set; } // Last time SMS/Email were sent

        public AutomationRule(string name, string triggerDevice, string condition, string actionDevice, string action)
        {
            Name = name;
            Type = RuleType.Sensor;
            TriggerDevice = triggerDevice;
            Condition = condition;
            ConditionLogic = ConditionLogic.And;
            ActionDevice = actionDevice;
            Action = action;
            ActionParameters = "{}";
            CooldownSeconds = 0;
            IsActive = true;
            IsSystemRule = false;
        }

        public void Update(string name, string triggerDevice, string condition, string actionDevice, string action, 
            string? actionParameters = null, int cooldownSeconds = 0, ConditionLogic conditionLogic = ConditionLogic.And)
        {
            Name = name;
            TriggerDevice = triggerDevice;
            Condition = condition;
            ActionDevice = actionDevice;
            Action = action;
            ActionParameters = actionParameters ?? "{}";
            CooldownSeconds = cooldownSeconds;
            ConditionLogic = conditionLogic;
        }

        public void SetTimeBasedTrigger(string cronExpression)
        {
            Type = RuleType.Time;
            CronExpression = cronExpression;
            TriggerDevice = null;
        }

        public void SetSceneTrigger(string sceneName)
        {
            Type = RuleType.Scene;
            TriggerDevice = sceneName;
        }

        public void UpdateDeviceReference(string oldName, string newName)
        {
            if (TriggerDevice == oldName) TriggerDevice = newName;
            if (ActionDevice == oldName) ActionDevice = newName;
            // Also check Condition if it contains the name? 
            // Condition is usually "Value > X" or "NoData > X", not containing device name.
            // But if we had "light_sensor Value < 100", then yes. 
            // Current implementation uses "Condition" like "Value < 25" which is device-agnostic context.
            // The TriggerDevice provides the context.
            // However, ActionParameters might contain device name?
            // ActionParameters is JSON. We might need to parse it?
            if (ActionParameters.Contains($"\"{oldName}\""))
            {
                ActionParameters = ActionParameters.Replace($"\"{oldName}\"", $"\"{newName}\"");
            }
        }

        public bool CanExecute()
        {
            if (!IsActive) return false;
            if (LastTriggeredAt == null) return true;
            return (DateTime.UtcNow - LastTriggeredAt.Value).TotalSeconds >= CooldownSeconds;
        }

        public void MarkAsTriggered()
        {
            LastTriggeredAt = DateTime.UtcNow;
        }

        public void Toggle(bool isActive)
        {
            IsActive = isActive;
        }
        
        public void StartAlert()
        {
            AlertStartedAt = DateTime.UtcNow;
            AlertTriggerCount = 1;
            LastSmsEmailSentAt = DateTime.UtcNow;
        }
        
        public void IncrementAlertCount()
        {
            AlertTriggerCount++;
        }
        
        public void ClearAlert()
        {
            AlertStartedAt = null;
            AlertTriggerCount = 0;
            LastSmsEmailSentAt = null;
        }
        
        public void UpdateLastSmsEmailSent()
        {
            LastSmsEmailSentAt = DateTime.UtcNow;
        }
        
        public bool ShouldSendSmsEmail()
        {
            // Send if this is the first alert, or if 30 seconds have passed
            if (LastSmsEmailSentAt == null) return true;
            return (DateTime.UtcNow - LastSmsEmailSentAt.Value).TotalSeconds >= 30;
        }

        public static AutomationRule CreateHealthCheckRule(string deviceName, int maxInactiveMinutes = 5)
        {
            var rule = new AutomationRule(
                name: $"{deviceName} - Health Check",
                triggerDevice: deviceName,
                condition: $"NoData > {maxInactiveMinutes}",
                actionDevice: "SystemAlert",
                action: "sensor_offline"
            );
            rule.Type = RuleType.HealthCheck;
            rule.ActionParameters = $"{{\"deviceName\": \"{deviceName}\", \"maxInactiveMinutes\": {maxInactiveMinutes}}}";
            rule.CooldownSeconds = 300;
            rule.IsSystemRule = true;
            return rule;
        }

        public static AutomationRule CreateAnomalyDetectionRule(string deviceName, double minValue, double maxValue)
        {
            var rule = new AutomationRule(
                name: $"{deviceName} - Anomaly Detection",
                triggerDevice: deviceName,
                condition: $"Value < {minValue} OR Value > {maxValue}",
                actionDevice: "SystemAlert",
                action: "sensor_anomaly"
            );
            rule.Type = RuleType.HealthCheck;
            rule.ConditionLogic = ConditionLogic.Or;
            rule.ActionParameters = $"{{\"deviceName\": \"{deviceName}\", \"minValue\": {minValue}, \"maxValue\": {maxValue}}}";
            rule.CooldownSeconds = 600;
            rule.IsSystemRule = true;
            return rule;
        }
    }

    public enum RuleType
    {
        Sensor,      // Triggered by sensor value
        Time,        // Triggered by schedule (cron)
        Scene,       // Triggered by scene activation
        Device,      // Triggered by device state change
        Notification, // Triggered by notification event
        HealthCheck  // Sensor health monitoring
    }

    public enum ConditionLogic
    {
        And,
        Or
    }
}
