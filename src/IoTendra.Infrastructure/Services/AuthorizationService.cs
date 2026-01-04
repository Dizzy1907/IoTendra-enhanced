using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Services
{
    public class AuthorizationService : IAuthorizationService
    {
        private readonly IApplicationDbContext _context;

        public AuthorizationService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> HasPermissionAsync(Guid userId, string permission)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .ThenInclude(r => r.Permissions)
                .ThenInclude(rp => rp.Permission)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return false;

            // System Admin has all permissions
            if (user.UserRole.Type == RoleType.SystemAdmin) return true;

            return user.UserRole.Permissions
                .Any(rp => rp.IsGranted && rp.Permission.Name == permission);
        }

        public async Task<bool> CanAccessUrlAsync(Guid userId, string urlPath)
        {
            var userUrlPrefix = await GetUserUrlPrefixAsync(userId);
            if (string.IsNullOrEmpty(userUrlPrefix)) return false;

            // Extract URL prefix from path (e.g., "/admin/devices" -> "admin")
            var pathPrefix = urlPath.TrimStart('/').Split('/').FirstOrDefault()?.ToLower();
            
            return pathPrefix == userUrlPrefix.ToLower();
        }

        public async Task<string> GetUserUrlPrefixAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            return user?.UserRole?.UrlPrefix ?? "viewer";
        }

        public async Task<List<string>> GetUserPermissionsAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .ThenInclude(r => r.Permissions)
                .ThenInclude(rp => rp.Permission)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user?.UserRole == null) return new List<string>();

            // System Admin gets all permissions
            if (user.UserRole.Type == RoleType.SystemAdmin)
            {
                return await _context.Permissions.Select(p => p.Name).ToListAsync();
            }

            return user.UserRole.Permissions
                .Where(rp => rp.IsGranted)
                .Select(rp => rp.Permission.Name)
                .ToList();
        }

        public async Task<Role?> GetUserRoleAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            return user?.UserRole;
        }

        public async Task<bool> CanManageUserAsync(Guid managerId, Guid targetUserId)
        {
            var manager = await GetUserRoleAsync(managerId);
            var target = await GetUserRoleAsync(targetUserId);

            if (manager == null || target == null) return false;

            // System Admin can manage everyone
            if (manager.Type == RoleType.SystemAdmin) return true;

            // Tenant Admin can manage users in same tenant (except System Admins)
            if (manager.Type == RoleType.TenantAdmin && target.Type != RoleType.SystemAdmin)
            {
                var managerUser = await _context.Users.FindAsync(managerId);
                var targetUser = await _context.Users.FindAsync(targetUserId);
                return managerUser?.TenantId == targetUser?.TenantId;
            }

            return false;
        }

        public async Task<bool> CanControlDeviceAsync(Guid userId, Guid deviceId)
        {
            // Check if user has device control permission
            if (!await HasPermissionAsync(userId, "device:control")) return false;

            var user = await _context.Users.FindAsync(userId);
            var device = await _context.Devices.FindAsync(deviceId);

            if (user == null || device == null) return false;

            // Same tenant check
            if (user.TenantId != device.TenantId) return false;

            // If user has SubAccount, check if device is assigned to same SubAccount
            if (user.SubAccountId.HasValue)
            {
                return device.SubAccountId == user.SubAccountId;
            }

            return true;
        }

        public async Task<List<Guid>> GetAccessibleSubAccountsAsync(Guid userId)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user == null) return new List<Guid>();

            // System Admin and Tenant Admin can access all sub-accounts in tenant
            if (user.UserRole.Type == RoleType.SystemAdmin || user.UserRole.Type == RoleType.TenantAdmin)
            {
                return await _context.SubAccounts
                    .Where(sa => sa.TenantId == user.TenantId)
                    .Select(sa => sa.Id)
                    .ToListAsync();
            }

            // Other users can only access their assigned sub-account
            if (user.SubAccountId.HasValue)
            {
                return new List<Guid> { user.SubAccountId.Value };
            }

            return new List<Guid>();
        }
    }
}