namespace IoTendra.Domain.Constants
{
    /// <summary>
    /// Hardcoded permission definitions for the system.
    /// These permissions are immutable and assigned based on RoleType.
    /// </summary>
    public static class PermissionConstants
    {
        // User Management Permissions
        public const string UserView = "User.View";
        public const string UserCreate = "User.Create";
        public const string UserEdit = "User.Edit";
        public const string UserDelete = "User.Delete";
        public const string UserManage = "User.Manage";

        // Role Management Permissions
        public const string RoleView = "Role.View";
        public const string RoleManage = "Role.Manage";

        // Device Management Permissions
        public const string DeviceView = "Device.View";
        public const string DeviceControl = "Device.Control";
        public const string DeviceManage = "Device.Manage";

        // Room Management Permissions
        public const string RoomManage = "Room.Manage";

        // System Management Permissions
        public const string SystemManage = "System.Manage";

        // Report Permissions
        public const string ReportView = "Report.View";

        /// <summary>
        /// Get hardcoded permissions for a specific role type.
        /// Admin gets ALL permissions and this cannot be changed.
        /// </summary>
        public static string[] GetPermissionsForRole(Entities.RoleType roleType)
        {
            return roleType switch
            {
                Entities.RoleType.Admin => new[]
                {
                    // Admin has ALL permissions - UNCHANGEABLE
                    UserView, UserCreate, UserEdit, UserDelete, UserManage,
                    RoleView, RoleManage,
                    DeviceView, DeviceControl, DeviceManage,
                    RoomManage,
                    SystemManage,
                    ReportView
                },
                
                Entities.RoleType.HomeOwner => new[]
                {
                    // Home Owner: Full user/role/device/room management, rules, scenes
                    UserView, UserCreate, UserEdit, UserDelete, UserManage,
                    RoleView, RoleManage,
                    DeviceView, DeviceControl, DeviceManage,
                    RoomManage,
                    ReportView
                },
                
                Entities.RoleType.Adult => new[]
                {
                    // Adult: Device, rules, scenes management - no user/role management
                    UserView, UserCreate, UserEdit, UserDelete, UserManage,
                    DeviceView, DeviceControl, DeviceManage,
                    RoomManage,
                    ReportView
                },
                
                Entities.RoleType.Child => new[]
                {
                    // Child: Basic device viewing and limited control only
                    DeviceView, DeviceControl
                },
                
                _ => Array.Empty<string>()
            };
        }

        /// <summary>
        /// Check if a role type has a specific permission.
        /// </summary>
        public static bool RoleHasPermission(Entities.RoleType roleType, string permissionName)
        {
            var permissions = GetPermissionsForRole(roleType);
            return permissions.Contains(permissionName);
        }

        /// <summary>
        /// Get all available permissions in the system.
        /// </summary>
        public static string[] GetAllPermissions()
        {
            return new[]
            {
                UserView, UserCreate, UserEdit, UserDelete, UserManage,
                RoleView, RoleManage,
                DeviceView, DeviceControl, DeviceManage,
                RoomManage,
                SystemManage,
                ReportView
            };
        }
    }
}
