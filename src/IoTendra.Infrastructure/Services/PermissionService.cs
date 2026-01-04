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
    }
}