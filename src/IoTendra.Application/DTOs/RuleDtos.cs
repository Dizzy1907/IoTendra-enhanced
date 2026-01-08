using System.ComponentModel.DataAnnotations;

namespace IoTendra.Application.DTOs
{
    public class CreateRuleRequest
    {
        [Required]
        public required string Name { get; init; }

        public string? TriggerDevice { get; init; }

        [Required]
        public required string Condition { get; init; }

        [Required]
        public required string ActionDevice { get; init; }

        [Required]
        public required string Action { get; init; }
        
        // Optional
        public string ActionParameters { get; init; } = "{}";
        public int CooldownSeconds { get; init; }
    }

    public class UpdateRuleRequest : CreateRuleRequest
    {
        public bool IsActive { get; set; }
    }
}
