using System.ComponentModel.DataAnnotations;

namespace IoTendra.Application.DTOs
{
    public class CreateRuleRequest
    {
        [Required]
        public string Name { get; set; }

        public string? TriggerDevice { get; set; }

        [Required]
        public string Condition { get; set; }

        [Required]
        public string ActionDevice { get; set; }

        [Required]
        public string Action { get; set; }
        
        // Optional
        public string? ActionParameters { get; set; } = "{}";
        public int CooldownSeconds { get; set; } = 0;
    }

    public class UpdateRuleRequest : CreateRuleRequest
    {
        public bool IsActive { get; set; }
    }
}
