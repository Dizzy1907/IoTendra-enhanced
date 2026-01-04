using System;
using System.Collections.Generic;

namespace IoTendra.Domain.Entities
{
    public class Tenant
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public string Name { get; set; } = string.Empty;
        public string OwnerContact { get; set; } = string.Empty; // Email or Name of the contact person
        public int MaxUsers { get; set; } = 5;
        public int MaxDevices { get; set; } = 10;
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Navigation properties
        public virtual ICollection<User> Users { get; set; } = new List<User>();
        public virtual ICollection<SubAccount> SubAccounts { get; set; } = new List<SubAccount>();
        public virtual ICollection<RoleTemplate> RoleTemplates { get; set; } = new List<RoleTemplate>();
        // Devices collection will be added later when Device entity is refactored
    }
}
