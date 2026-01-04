using IoTendra.Domain.Common;
using System.ComponentModel.DataAnnotations;

namespace IoTendra.Domain.Entities
{
    public enum RoleType
    {
        SystemAdmin,    // /admin - Tüm sistem yönetimi
        TenantAdmin,    // /manager - Ev sahibi, kullanıcı yönetimi
        Manager,        // /manager - Kısıtlı yönetim
        Operator,       // /operator - Cihaz kontrolü
        Viewer,         // /viewer - Sadece görüntüleme
        Child           // /child - Çocuk güvenli erişim
    }

    public class Role : BaseEntity
    {
        [Required]
        [MaxLength(50)]
        public string Name { get; private set; }
        
        [MaxLength(200)]
        public string? Description { get; private set; }
        
        public RoleType Type { get; private set; }
        
        [Required]
        [MaxLength(20)]
        public string UrlPrefix { get; private set; } // admin, manager, operator, viewer, child
        
        public bool IsSystemRole { get; private set; } // Sistem rolleri silinemez
        
        public bool IsActive { get; private set; } = true;
        
        // Navigation
        public virtual ICollection<RolePermission> Permissions { get; private set; } = new List<RolePermission>();
        public virtual ICollection<User> Users { get; private set; } = new List<User>();

        private Role() { }

        public Role(string name, RoleType type, string urlPrefix, string? description = null, bool isSystemRole = false)
        {
            Id = Guid.NewGuid();
            Name = name;
            Type = type;
            UrlPrefix = urlPrefix.ToLower();
            Description = description;
            IsSystemRole = isSystemRole;
        }

        public void UpdateDetails(string name, string? description)
        {
            Name = name;
            Description = description;
        }

        public void ToggleStatus(bool isActive)
        {
            if (!IsSystemRole) // Sistem rolleri devre dışı bırakılamaz
                IsActive = isActive;
        }
    }
}