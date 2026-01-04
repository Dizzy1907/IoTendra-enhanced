using System;

namespace IoTendra.Domain.Entities
{
    public class RoleTemplate
    {
        public Guid Id { get; set; } = Guid.NewGuid();

        public Guid? TenantId { get; set; } // Null = Global Template defined by System Owner
        public virtual Tenant? Tenant { get; set; }

        public string Name { get; set; } = string.Empty; // e.g. "Admin", "User", "Child"
        
        public string PermissionsJson { get; set; } = "[]"; // JSON array of permission strings e.g. ["device.view", "device.control"]
    }
}
