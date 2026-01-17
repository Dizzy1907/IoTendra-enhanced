
using System.Collections.Generic;

namespace IoTendra.Application.DTOs
{
    public class SmartSceneConfig
    {
        public List<string> RoomNames { get; set; } = new();
        public List<SceneTrigger> Triggers { get; set; } = new();
        public SceneSchedule? Schedule { get; set; }
    }

    public class SceneTrigger
    {
        public string Room { get; set; } = "";
        public string SensorType { get; set; } = ""; // "Motion", "Temperature", "WaterLeak", "CO2"
        public string Condition { get; set; } = ""; // "DETECTED", "GREATER_THAN", "LESS_THAN"
        public double? Threshold { get; set; } // For Temperature/CO2
        public List<SceneAction> Actions { get; set; } = new();
    }

    public class SceneAction
    {
        public string Room { get; set; } = "";
        public string DeviceId { get; set; } = "";
        public string DeviceName { get; set; } = "";
        public string ActionType { get; set; } = "";
        public string? TargetState { get; set; }
        public int? DimPercentage { get; set; }
        public double? TargetTemperature { get; set; }
        public string? TempUnit { get; set; }
        public string? NotificationMessage { get; set; }
    }

    public class SceneSchedule 
    {
        public string Cron { get; set; } = "";
        public List<string> Days { get; set; } = new();
        public string Time { get; set; } = "";
    }
}
