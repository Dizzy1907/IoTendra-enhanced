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
        /// <summary>The last run; also set when the scene is made, rescheduled or switched on, so earlier times never run.</summary>
        public DateTime? LastRunAt { get; private set; }

        // Role-based access control (JSON array of Role IDs)
        public string? AllowedRoleIds { get; private set; }

        public SmartScene(string name, string roomName, SceneTemplateType templateType, Guid targetDeviceId, string actionCommand, string cronExpression)
        {
            Name = name;
            RoomName = roomName;
            TemplateType = templateType;
            TargetDeviceId = targetDeviceId;
            ActionCommand = actionCommand;
            CronExpression = cronExpression;
            IsEnabled = true;
            LastRunAt = DateTime.UtcNow;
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
            if (cronExpression != CronExpression) LastRunAt = DateTime.UtcNow;
            CronExpression = cronExpression;
        }

        public void Toggle(bool isEnabled)
        {
            if (isEnabled && !IsEnabled) LastRunAt = DateTime.UtcNow;
            IsEnabled = isEnabled;
        }

        public void MarkAsRun()
        {
            LastRunAt = DateTime.UtcNow;
        }

        /// <summary>
        /// Update which roles can see and activate this scene.
        /// Pass null or empty array to allow all roles.
        /// </summary>
        public void UpdateAllowedRoles(Guid[]? roleIds)
        {
            AllowedRoleIds = roleIds != null && roleIds.Length > 0
                ? System.Text.Json.JsonSerializer.Serialize(roleIds)
                : null;
        }

        /// <summary>
        /// Get the list of role IDs that can access this scene.
        /// </summary>
        public Guid[] GetAllowedRoleIds()
        {
            if (string.IsNullOrEmpty(AllowedRoleIds)) return Array.Empty<Guid>();
            return System.Text.Json.JsonSerializer.Deserialize<Guid[]>(AllowedRoleIds) ?? Array.Empty<Guid>();
        }

        /// <summary>
        /// Check if a specific role can access this scene.
        /// If no roles are specified, all roles can access.
        /// </summary>
        public bool IsVisibleTo(Role role) => role.Type == RoleType.Admin || CanBeAccessedByRole(role.Id);

        public bool CanBeAccessedByRole(Guid roleId)
        {
            if (string.IsNullOrEmpty(AllowedRoleIds)) return true; // No restriction
            var allowedRoles = GetAllowedRoleIds();
            return allowedRoles.Contains(roleId);
        }
    }

    public enum SceneTemplateType
    {
        GoodMorning,
        CinemaMode,
        Away,
        Relax,
        Custom
    }
}
