using IoTendra.Domain.Common;
using System.ComponentModel.DataAnnotations;

namespace IoTendra.Domain.Entities
{
    public enum PermissionCategory
    {
        System,         // Sistem yönetimi
        User,           // Kullanıcı yönetimi  
        Device,         // Cihaz yönetimi
        SubAccount,     // Alt hesap yönetimi
        Sensor,         // Sensör verileri
        Control,        // Cihaz kontrolü
        Report,         // Raporlar
        Profile         // Profil yönetimi
    }

    public class Permission : BaseEntity
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; private set; } // device:view, device:control, user:create
        
        [MaxLength(200)]
        public string? Description { get; private set; }
        
        public PermissionCategory Category { get; private set; }
        
        public bool IsSystemPermission { get; private set; } // Sistem izinleri silinemez
        
        // Navigation
        public virtual ICollection<RolePermission> RolePermissions { get; private set; } = new List<RolePermission>();

        private Permission() { }

        public Permission(string name, PermissionCategory category, string? description = null, bool isSystemPermission = false)
        {
            Id = Guid.NewGuid();
            Name = name;
            Category = category;
            Description = description;
            IsSystemPermission = isSystemPermission;
        }
    }

    public class RolePermission : BaseEntity
    {
        public Guid RoleId { get; private set; }
        public virtual Role Role { get; private set; } = null!;
        
        public Guid PermissionId { get; private set; }
        public virtual Permission Permission { get; private set; } = null!;
        
        public bool IsGranted { get; private set; } = true;

        private RolePermission() { }

        public RolePermission(Guid roleId, Guid permissionId, bool isGranted = true)
        {
            Id = Guid.NewGuid();
            RoleId = roleId;
            PermissionId = permissionId;
            IsGranted = isGranted;
        }

        public void TogglePermission(bool isGranted)
        {
            IsGranted = isGranted;
        }
    }
}