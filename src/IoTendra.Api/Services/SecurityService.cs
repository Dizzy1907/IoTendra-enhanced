using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Services
{
    public class SecurityService
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditRepository;

        public SecurityService(IApplicationDbContext context, IAuditLogRepository auditRepository)
        {
            _context = context;
            _auditRepository = auditRepository;
        }

        public async Task LogActivityAsync(string username, string eventType, string? actor = null, string? details = null)
        {
            var log = new AuditLog(username, eventType, actor, details);
            await _auditRepository.InsertAsync(log);
        }

        public async Task<List<AuditLog>> GetAuditLogsAsync(int count = 100)
        {
            var logs = await _auditRepository.GetRecentAsync(count);
            return logs.ToList();
        }

        public async Task<List<User>> GetUsersAsync()
        {
            return await _context.Users.ToListAsync();
        }

        public async Task CreateUserAsync(string username, string email, UserRole role, string adminUsername)
        {
            var user = new User(username, email, role);
            _context.Users.Add(user);
            await _context.SaveChangesAsync(CancellationToken.None);
            await LogActivityAsync(username, "USER_CREATED", adminUsername, $"Role: {role}");
        }

        public async Task ToggleUserStatusAsync(Guid userId, bool isActive, string adminUsername)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null) throw new Exception("User not found");

            user.ToggleStatus(isActive);
            await _context.SaveChangesAsync(CancellationToken.None);
            await LogActivityAsync(user.UserName, "STATUS_CHANGE", adminUsername, $"Active: {isActive}");
        }
        
        public async Task UpdateUserRoleAsync(Guid userId, UserRole role, string adminUsername)
        {
             var user = await _context.Users.FindAsync(userId);
             if (user == null) throw new Exception("User not found");

             user.UpdateRole(role);
             await _context.SaveChangesAsync(CancellationToken.None);
             await LogActivityAsync(user.UserName, "ROLE_CHANGE", adminUsername, $"New Role: {role}");
        }
    }
}
