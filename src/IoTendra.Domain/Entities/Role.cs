using IoTendra.Domain.Common;
using System.ComponentModel.DataAnnotations;

namespace IoTendra.Domain.Entities
{
    public enum RoleType
    {
        Admin = 0,      // Full system access (the home owner)
        Adult = 2,      // Limited management (no security/devices)
        Child = 3       // Basic access only
    }

    public class Role : BaseEntity
    {
        [Required]
        [MaxLength(50)]
        public string Name { get; private set; } = null!;
        
        [MaxLength(200)]
        public string? Description { get; private set; }
        
        public RoleType Type { get; private set; }
        
        [Required]
        [MaxLength(20)]
        public string UrlPrefix { get; private set; } = null!; // admin, manager, operator, viewer, child
        
        public bool IsSystemRole { get; private set; } // Sistem rolleri silinemez
        
        public bool IsActive { get; private set; } = true;
        
        // Stored as JSON arrays
        public string? AllowedRoomIds { get; private set; }
        public string? AllowedDeviceIds { get; private set; }
        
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

        /// <summary>Only a role an Admin made can change what it works like, and never into Admin.</summary>
        public void ChangeType(RoleType type)
        {
            if (!IsSystemRole && type != RoleType.Admin) { Type = type; UrlPrefix = type.ToString().ToLowerInvariant(); }
        }

        public void UpdateAccessLists(string[]? allowedRooms, string[]? allowedDevices)
        {
            AllowedRoomIds = allowedRooms != null && allowedRooms.Length > 0 
                ? System.Text.Json.JsonSerializer.Serialize(allowedRooms) 
                : null;
            AllowedDeviceIds = allowedDevices != null && allowedDevices.Length > 0 
                ? System.Text.Json.JsonSerializer.Serialize(allowedDevices) 
                : null;
        }

        public string[] GetAllowedRoomIds()
        {
            if (string.IsNullOrEmpty(AllowedRoomIds)) return Array.Empty<string>();
            return System.Text.Json.JsonSerializer.Deserialize<string[]>(AllowedRoomIds) ?? Array.Empty<string>();
        }

        public string[] GetAllowedDeviceIds()
        {
            if (string.IsNullOrEmpty(AllowedDeviceIds)) return Array.Empty<string>();
            return System.Text.Json.JsonSerializer.Deserialize<string[]>(AllowedDeviceIds) ?? Array.Empty<string>();
        }

        public void ToggleStatus(bool isActive)
        {
            if (!IsSystemRole) // System roles cannot be switched off
                IsActive = isActive;
        }

        /// <summary>
        /// Get hardcoded permissions for this role based on RoleType.
        /// These permissions are immutable and cannot be changed.
        /// </summary>
        public string[] GetHardcodedPermissions()
        {
            return Constants.PermissionConstants.GetPermissionsForRole(Type);
        }

        /// <summary>
        /// Check if this role has a specific permission based on hardcoded rules.
        /// </summary>
        public bool HasPermission(string permissionName)
        {
            return Constants.PermissionConstants.RoleHasPermission(Type, permissionName);
        }

        /// <summary>
        /// Validate if this role can be deleted.
        /// Admin roles cannot be deleted.
        /// </summary>
        public bool CanBeDeleted()
        {
            return Type != RoleType.Admin;
        }
    }
}