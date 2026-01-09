using System;

namespace IoTendra.Application.DTOs
{
    public class AutomationRuleDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string TriggerDevice { get; set; } = string.Empty;
        public string Condition { get; set; } = string.Empty;
        public string ActionDevice { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
        public string ActionParameters { get; set; } = "{}";
        public int CooldownSeconds { get; set; }
        public bool IsActive { get; set; }
        public DateTime? LastTriggered { get; set; }
    }

    public class CreateRuleCommandDto
    {
        public string Name { get; set; } = string.Empty;
        public string? TriggerDevice { get; set; }
        public string Condition { get; set; } = string.Empty;
        public string ActionDevice { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
        public string? ActionParameters { get; set; }
        public int CooldownSeconds { get; set; }
    }

    public class UpdateRuleCommandDto : CreateRuleCommandDto
    {
        public bool IsActive { get; set; }
    }
}
