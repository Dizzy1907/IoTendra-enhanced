using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class SmartScene : BaseEntity
    {
        public string Name { get; private set; }
        public string Description { get; private set; }
        public string ImageUrl { get; private set; }
        public string? ConfigJson { get; private set; } // Stores complex configuration
        public string RoomName { get; private set; }
        public SceneTemplateType TemplateType { get; private set; }
        
        // Defines the target device for this scene (e.g., the specific Curtain or Light)
        public Guid TargetDeviceId { get; private set; }
        
        // Command to execute (e.g., "OPEN", "ON", "SET_24")
        public string ActionCommand { get; private set; }
        
        public string CronExpression { get; private set; } // "30 7 * * *"
        public bool IsEnabled { get; private set; }
        public DateTime? LastRunAt { get; private set; }

        public SmartScene(string name, string roomName, SceneTemplateType templateType, Guid targetDeviceId, string actionCommand, string cronExpression)
        {
            Name = name;
            RoomName = roomName;
            TemplateType = templateType;
            TargetDeviceId = targetDeviceId;
            ActionCommand = actionCommand;
            CronExpression = cronExpression;
            IsEnabled = true;
            Description = $"{templateType} scene for {roomName}";
            ImageUrl = "assets/scenes/default.jpg"; // Default
        }

        public void UpdateDetails(string name, string description, string imageUrl)
        {
            Name = name;
            Description = description;
            ImageUrl = imageUrl;
        }

        public void UpdateConfig(string configJson)
        {
            ConfigJson = configJson;
        }

        public void UpdateSchedule(string cronExpression)
        {
            CronExpression = cronExpression;
        }

        public void Toggle(bool isEnabled)
        {
            IsEnabled = isEnabled;
        }

        public void MarkAsRun()
        {
            LastRunAt = DateTime.UtcNow;
        }
    }

    public enum SceneTemplateType
    {
        GoodMorning,
        CinemaMode,
        Away,
        Relax,
        Safety,
        Custom
    }
}
