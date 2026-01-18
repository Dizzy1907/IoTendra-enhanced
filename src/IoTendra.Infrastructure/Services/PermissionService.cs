using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Services
{
    public class PermissionService : IPermissionService
    {
        private readonly IApplicationDbContext _context;

        public PermissionService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<Permission>> GetAllPermissionsAsync()
        {
            return await _context.Permissions
                .OrderBy(p => p.Category)
                .ThenBy(p => p.Name)
                .ToListAsync();
        }

        public async Task<Permission?> GetPermissionByNameAsync(string name)
        {
            return await _context.Permissions
                .FirstOrDefaultAsync(p => p.Name == name);
        }

        public async Task<Permission> CreatePermissionAsync(string name, PermissionCategory category, string? description = null)
        {
            var permission = new Permission(name, category, description, false);
            _context.Permissions.Add(permission);
            await _context.SaveChangesAsync(CancellationToken.None);
            return permission;
        }

        public async Task InitializeSystemPermissionsAsync()
        {
            var systemPermissions = new[]
            {
                // System permissions
                new { Name = "system:manage", Category = PermissionCategory.System, Description = "Full system management" },
                new { Name = "system:view", Category = PermissionCategory.System, Description = "View system information" },
                
                // User permissions
                new { Name = "user:create", Category = PermissionCategory.User, Description = "Create new users" },
                new { Name = "user:view", Category = PermissionCategory.User, Description = "View user information" },
                new { Name = "user:edit", Category = PermissionCategory.User, Description = "Edit user details" },
                new { Name = "user:delete", Category = PermissionCategory.User, Description = "Delete users" },
                new { Name = "user:assign-role", Category = PermissionCategory.User, Description = "Assign roles to users" },
                
                // Device permissions
                new { Name = "device:create", Category = PermissionCategory.Device, Description = "Register new devices" },
                new { Name = "device:view", Category = PermissionCategory.Device, Description = "View device information" },
                new { Name = "device:edit", Category = PermissionCategory.Device, Description = "Edit device settings" },
                new { Name = "device:delete", Category = PermissionCategory.Device, Description = "Remove devices" },
                new { Name = "device:control", Category = PermissionCategory.Control, Description = "Control device operations" },
                new { Name = "device:assign", Category = PermissionCategory.Device, Description = "Assign devices to sub-accounts" },
                
                // Sub-account permissions
                new { Name = "subaccount:create", Category = PermissionCategory.SubAccount, Description = "Create sub-accounts" },
                new { Name = "subaccount:view", Category = PermissionCategory.SubAccount, Description = "View sub-accounts" },
                new { Name = "subaccount:edit", Category = PermissionCategory.SubAccount, Description = "Edit sub-accounts" },
                new { Name = "subaccount:delete", Category = PermissionCategory.SubAccount, Description = "Delete sub-accounts" },
                
                // Sensor permissions
                new { Name = "sensor:view", Category = PermissionCategory.Sensor, Description = "View sensor data" },
                new { Name = "sensor:history", Category = PermissionCategory.Sensor, Description = "View sensor history" },
                
                // Control permissions (child-safe)
                new { Name = "control:light", Category = PermissionCategory.Control, Description = "Control lights" },
                new { Name = "control:curtain", Category = PermissionCategory.Control, Description = "Control curtains" },
                new { Name = "control:temperature", Category = PermissionCategory.Control, Description = "Control temperature" },
                new { Name = "control:security", Category = PermissionCategory.Control, Description = "Control security systems" },
                
                // Report permissions
                new { Name = "report:view", Category = PermissionCategory.Report, Description = "View reports" },
                new { Name = "report:export", Category = PermissionCategory.Report, Description = "Export reports" },
                
                // Profile permissions
                new { Name = "profile:view", Category = PermissionCategory.Profile, Description = "View own profile" },
                new { Name = "profile:edit", Category = PermissionCategory.Profile, Description = "Edit own profile" }
            };

            foreach (var permData in systemPermissions)
            {
                var existingPermission = await _context.Permissions
                    .FirstOrDefaultAsync(p => p.Name == permData.Name);

                if (existingPermission == null)
                {
                    var permission = new Permission(permData.Name, permData.Category, permData.Description, true);
                    _context.Permissions.Add(permission);
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);
        }

        // ===== NEW: Hardcoded Permission Checking =====

        public async Task<bool> HasPermissionAsync(Guid userId, string permissionName)
        {
            var roleType = await GetUserRoleTypeAsync(userId);
            if (roleType == null) return false;

            return Domain.Constants.PermissionConstants.RoleHasPermission(roleType.Value, permissionName);
        }

        public async Task<bool> CanAccessRoomAsync(Guid userId, Guid roomId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return false;

            // Admin and HomeOwner have access to all rooms
            if (user.UserRole.Type == RoleType.Admin || user.UserRole.Type == RoleType.HomeOwner)
                return true;

            // Check if room is in the allowed list
            var allowedRoomIds = user.UserRole.GetAllowedRoomIds();
            if (allowedRoomIds.Length == 0) return false; // No rooms assigned

            return allowedRoomIds.Contains(roomId.ToString());
        }

        public async Task<bool> CanAccessDeviceAsync(Guid userId, Guid deviceId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return false;

            // Admin and HomeOwner have access to all devices
            if (user.UserRole.Type == RoleType.Admin || user.UserRole.Type == RoleType.HomeOwner)
                return true;

            // Check if device is in the allowed device list
            var allowedDeviceIds = user.UserRole.GetAllowedDeviceIds();
            if (allowedDeviceIds.Contains(deviceId.ToString()))
                return true;

            // Check if device's room (SubAccount) is in the allowed rooms list
            var allowedRoomIds = user.UserRole.GetAllowedRoomIds();
            if (allowedRoomIds.Length > 0)
            {
                var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId);
                if (device?.SubAccountId != null && allowedRoomIds.Contains(device.SubAccountId.ToString()))
                    return true;
            }

            return false;
        }

        public async Task<bool> CanAccessSceneAsync(Guid userId, Guid sceneId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return false;

            var scene = await _context.SmartScenes.FirstOrDefaultAsync(s => s.Id == sceneId);
            if (scene == null) return false;

            // Check if user's role is in the allowed roles for this scene
            return scene.CanBeAccessedByRole(user.RoleId);
        }

        public async Task<List<Guid>> GetAccessibleRoomIdsAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return new List<Guid>();

            // Admin and HomeOwner have access to all rooms
            if (user.UserRole.Type == RoleType.Admin || user.UserRole.Type == RoleType.HomeOwner)
            {
                return await _context.SubAccounts
                    .Where(s => s.TenantId == user.TenantId)
                    .Select(s => s.Id)
                    .ToListAsync();
            }

            // Parse allowed room IDs from role
            var allowedRoomIds = user.UserRole.GetAllowedRoomIds();
            return allowedRoomIds
                .Select(id => Guid.TryParse(id, out var guid) ? guid : Guid.Empty)
                .Where(id => id != Guid.Empty)
                .ToList();
        }

        public async Task<List<Guid>> GetAccessibleDeviceIdsAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return new List<Guid>();

            // Admin and HomeOwner have access to all devices
            if (user.UserRole.Type == RoleType.Admin || user.UserRole.Type == RoleType.HomeOwner)
            {
                return await _context.Devices
                    .Where(d => d.TenantId == user.TenantId)
                    .Select(d => d.Id)
                    .ToListAsync();
            }

            // Get allowed device IDs (specific devices)
            var allowedDeviceIds = user.UserRole.GetAllowedDeviceIds();
            var deviceIds = allowedDeviceIds
                .Select(id => Guid.TryParse(id, out var guid) ? guid : Guid.Empty)
                .Where(id => id != Guid.Empty)
                .ToList();

            // Get allowed room IDs (SubAccount IDs)
            var allowedRoomIds = user.UserRole.GetAllowedRoomIds();

            // If user has allowed rooms, get all devices in those rooms
            if (allowedRoomIds.Length > 0)
            {
                // Parse room IDs to GUIDs for comparison
                var allowedRoomGuids = allowedRoomIds
                    .Select(id => Guid.TryParse(id, out var guid) ? guid : Guid.Empty)
                    .Where(id => id != Guid.Empty)
                    .ToList();

                var devicesInAllowedRooms = await _context.Devices
                    .Where(d => d.TenantId == user.TenantId && d.SubAccountId != null && allowedRoomGuids.Contains(d.SubAccountId.Value))
                    .Select(d => d.Id)
                    .ToListAsync();

                // Combine specific device IDs with devices from allowed rooms
                deviceIds = deviceIds.Union(devicesInAllowedRooms).ToList();
            }

            return deviceIds;
        }

        public async Task<RoleType?> GetUserRoleTypeAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            return user?.UserRole?.Type;
        }

        public async Task<string[]> GetUserPermissionsAsync(Guid userId)
        {
            var roleType = await GetUserRoleTypeAsync(userId);
            if (roleType == null) return Array.Empty<string>();

            return Domain.Constants.PermissionConstants.GetPermissionsForRole(roleType.Value);
        }
    }
}