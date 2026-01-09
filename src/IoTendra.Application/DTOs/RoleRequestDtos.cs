using System;

namespace IoTendra.Application.DTOs
{
    /// <summary>
    /// Request DTO for creating a new role
    /// </summary>
    public class CreateRoleRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public RolePermissions Permissions { get; set; } = new();
        public string[] AllowedRooms { get; set; } = Array.Empty<string>();
        public string[] AllowedDevices { get; set; } = Array.Empty<string>();
    }

    /// <summary>
    /// Request DTO for updating an existing role
    /// </summary>
    public class UpdateRoleRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public RolePermissions Permissions { get; set; } = new();
        public string[] AllowedRooms { get; set; } = Array.Empty<string>();
        public string[] AllowedDevices { get; set; } = Array.Empty<string>();
    }

    /// <summary>
    /// Role permissions configuration
    /// </summary>
    public class RolePermissions
    {
        public bool CanManageUsers { get; set; }
        public bool CanManageRoles { get; set; }
        public bool CanManageDevices { get; set; }
        public bool CanManageRooms { get; set; }
        public bool CanViewReports { get; set; }
        public bool CanManageSystem { get; set; }
    }
}
