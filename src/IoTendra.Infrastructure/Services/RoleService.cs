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

        public async Task<bool> UpdateRoleAsync(Guid roleId, string name, string? description, bool isActive, string[]? allowedRooms, string[]? allowedDevices, RoleType? type = null)
        {
            var role = await _context.Roles.FindAsync(roleId);
            if (role == null) return false;
            if (type != null) role.ChangeType(type.Value);

            // Update details (name and description)
            role.UpdateDetails(name, description);

            // Update active status (system roles cannot be deactivated)
            role.ToggleStatus(isActive);

            // Update allowed rooms and devices
            role.UpdateAccessLists(allowedRooms, allowedDevices);

            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<List<SubAccount>> GetAllRoomsAsync()
        {
            return await _context.SubAccounts
                .OrderBy(r => r.Name)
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