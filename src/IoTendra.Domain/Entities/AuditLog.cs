using System;
using System.ComponentModel.DataAnnotations;
using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class AuditLog : BaseEntity
    {
        [Required]
        public string Username { get; set; } = null!; // Who is the event about?

        public string? ActorUsername { get; set; } // Who performed the action? (null if same as Username)

        [Required]
        public string EventType { get; set; } = null!; // LOGIN, LOGOUT, ADMIN_ACTION

        public DateTime Timestamp { get; set; } = DateTime.UtcNow;

        public string? Details { get; set; } // JSON or text description

        public AuditLog() { }

        public AuditLog(string username, string eventType, string? actorUsername = null, string? details = null)
        {
            Username = username;
            EventType = eventType;
            ActorUsername = actorUsername;
            Details = details;
            Timestamp = DateTime.UtcNow;
        }
    }
}
