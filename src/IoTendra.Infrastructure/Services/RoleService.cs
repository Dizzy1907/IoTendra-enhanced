using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Services
{
    public class RoleService : IRoleService
    {
        private readonly IApplicationDbContext _context;

        public RoleService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<Role>> GetAllRolesAsync()
        {
            return await _context.Roles
                .Include(r => r.Permissions)
                .ThenInclude(rp => rp.Permission)
                .Where(r => r.IsActive)
                .OrderBy(r => r.Name)
                .ToListAsync();
        }

        public async Task<Role?> GetRoleByIdAsync(Guid roleId)
        {
            return await _context.Roles
                .Include(r => r.Permissions)
                .ThenInclude(rp => rp.Permission)
                .FirstOrDefaultAsync(r => r.Id == roleId);
        }

        public async Task<Role> CreateRoleAsync(string name, RoleType type, string urlPrefix, string? description = null)
        {
            var role = new Role(name, type, urlPrefix, description);
            _context.Roles.Add(role);
            await _context.SaveChangesAsync(CancellationToken.None);
            return role;
        }

        public async Task<bool> AssignPermissionToRoleAsync(Guid roleId, Guid permissionId)
        {
            var role = await _context.Roles.FindAsync(roleId);
            var permission = await _context.Permissions.FindAsync(permissionId);

            if (role == null || permission == null) return false;

            var existing = await _context.RolePermissions
                .FirstOrDefaultAsync(rp => rp.RoleId == roleId && rp.PermissionId == permissionId);

            if (existing == null)
            {
                var rolePermission = new RolePermission(roleId, permissionId);
                _context.RolePermissions.Add(rolePermission);
                await _context.SaveChangesAsync(CancellationToken.None);
            }

            return true;
        }

        public async Task<bool> RemovePermissionFromRoleAsync(Guid roleId, Guid permissionId)
        {
            var rolePermission = await _context.RolePermissions
                .FirstOrDefaultAsync(rp => rp.RoleId == roleId && rp.PermissionId == permissionId);

            if (rolePermission != null)
            {
                _context.RolePermissions.Remove(rolePermission);
                await _context.SaveChangesAsync(CancellationToken.None);
                return true;
            }

            return false;
        }

        public async Task<List<Permission>> GetRolePermissionsAsync(Guid roleId)
        {
            return await _context.RolePermissions
                .Where(rp => rp.RoleId == roleId && rp.IsGranted)
                .Include(rp => rp.Permission)
                .Select(rp => rp.Permission)
                .ToListAsync();
        }

        public async Task<bool> DeleteRoleAsync(Guid roleId)
        {
            var role = await _context.Roles.FindAsync(roleId);
            if (role == null || role.IsSystemRole) return false;

            // Check if any users are using this role
            var usersWithRole = await _context.Users.CountAsync(u => u.RoleId == roleId);
            if (usersWithRole > 0) return false;

            _context.Roles.Remove(role);
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> UpdateRoleAsync(Guid roleId, string name, string? description, bool isActive, string[]? allowedRooms, string[]? allowedDevices)
        {
            var role = await _context.Roles.FindAsync(roleId);
            if (role == null) return false;

            // Update details (name and description)
            role.UpdateDetails(name, description);

            // Update active status (system roles cannot be deactivated)
            role.ToggleStatus(isActive);

            // Update allowed rooms and devices
            role.UpdateAccessLists(allowedRooms, allowedDevices);

            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task InitializeSystemRolesAsync()
        {
            var systemRoles = new[]
            {
                new { Name = "Admin", Type = RoleType.Admin, UrlPrefix = "admin", Description = "Full system access" },
                new { Name = "HomeOwner", Type = RoleType.HomeOwner, UrlPrefix = "homeowner", Description = "Home owner with full management" },
                new { Name = "Adult", Type = RoleType.Adult, UrlPrefix = "adult", Description = "Limited management access" },
                new { Name = "Child", Type = RoleType.Child, UrlPrefix = "child", Description = "Child-safe device access" }
            };

            foreach (var roleData in systemRoles)
            {
                var existingRole = await _context.Roles
                    .FirstOrDefaultAsync(r => r.Type == roleData.Type);

                if (existingRole == null)
                {
                    var isSystem = roleData.Type == RoleType.Admin;
                    var role = new Role(roleData.Name, roleData.Type, roleData.UrlPrefix, roleData.Description, isSystem);
                    _context.Roles.Add(role);
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);
        }

        public async Task<List<string>> GetAllRoomsAsync()
        {
            return await _context.Devices
                .Where(d => !string.IsNullOrEmpty(d.Room))
                .Select(d => d.Room!)
                .Distinct()
                .OrderBy(r => r)
                .ToListAsync();
        }

        public async Task<List<Device>> GetAllDevicesAsync()
        {
            return await _context.Devices
                .OrderBy(d => d.Name)
                .ToListAsync();
        }
    }
}