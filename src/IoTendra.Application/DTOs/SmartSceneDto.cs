using System;
using System.Collections.Generic;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.DTOs
{
    public class SmartSceneDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string ImageUrl { get; set; } = string.Empty;
        public string RoomName { get; set; } = string.Empty;
        public bool IsEnabled { get; set; }
        public SceneTemplateType TemplateType { get; set; }
        public string CronExpression { get; set; } = string.Empty;
        public Guid TargetDeviceId { get; set; }
        public string ActionCommand { get; set; } = string.Empty;
        public string ConfigJson { get; set; } = "{}";
        public Guid[] AllowedRoleIds { get; set; } = Array.Empty<Guid>();
    }

    public class CreateSmartSceneCommandDto
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public string? RoomName { get; set; } // Legacy/Single
        public List<string>? RoomNames { get; set; } // Multi
        public SceneTemplateType TemplateType { get; set; }
        public string? ActionCommand { get; set; }
        public string? CronExpression { get; set; }
        public SmartSceneConfig? Config { get; set; }
        public Guid[]? AllowedRoleIds { get; set; }
    }

    public class UpdateSmartSceneCommandDto
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public string? CronExpression { get; set; }
        public bool IsEnabled { get; set; }
        public SmartSceneConfig? Config { get; set; }
        public Guid[]? AllowedRoleIds { get; set; }
    }
}
