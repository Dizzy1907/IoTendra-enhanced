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

        public async Task<bool> CanAccessDeviceAsync(Guid userId, Guid deviceId) =>
            (await GetAccessibleDeviceIdsAsync(userId)).Contains(deviceId);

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
    }
}
