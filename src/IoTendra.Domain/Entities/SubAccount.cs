using System;
using System.Collections.Generic;

namespace IoTendra.Domain.Entities
{
    public class SubAccount
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        
        public Guid TenantId { get; set; }
        public virtual Tenant Tenant { get; set; } = null!;

        public string Name { get; set; } = string.Empty; // e.g. "Main House", "Summer House"
        public string? Description { get; set; }
        public string Address { get; set; } = string.Empty;
        
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public virtual ICollection<User> Users { get; set; } = new List<User>();
        // Devices collection to be added later
    }
}
