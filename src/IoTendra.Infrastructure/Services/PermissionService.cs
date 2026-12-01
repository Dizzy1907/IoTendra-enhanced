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

        public async Task<bool> CanAccessRoomAsync(Guid userId, Guid roomId) =>
            (await GetAccessibleRoomIdsAsync(userId)).Contains(roomId);

        public async Task<bool> CanAccessDeviceAsync(Guid userId, Guid deviceId) =>
            (await GetAccessibleDeviceIdsAsync(userId)).Contains(deviceId);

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

        // Admin and Adult see the whole home; a Child sees only the rooms an admin picked for them.
        public async Task<List<Guid>> GetAccessibleRoomIdsAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return new List<Guid>();

            if (user.UserRole.Type != RoleType.Child)
                return await _context.SubAccounts.Select(s => s.Id).ToListAsync();

            return user.GetAllowedRoomIds().ToList();
        }

        public async Task<List<Guid>> GetAccessibleDeviceIdsAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return new List<Guid>();

            if (user.UserRole.Type != RoleType.Child)
                return await _context.Devices.Select(d => d.Id).ToListAsync();

            var rooms = user.GetAllowedRoomIds();
            return await _context.Devices
                .Where(d => d.SubAccountId != null && rooms.Contains(d.SubAccountId.Value))
                .Select(d => d.Id)
                .ToListAsync();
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