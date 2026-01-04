using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;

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

        public async Task<string> CreateUserAsync(string username, string email, Guid tenantId, Guid roleId, string adminUsername)
        {
            var user = new User(username, email, tenantId, roleId);
            
            // Generate Activation Token
            var tokenBytes = RandomNumberGenerator.GetBytes(32);
            var token = Convert.ToBase64String(tokenBytes);
            
            // Hash and Store
            var tokenHash = ComputeHash(token);
            user.SetActivationToken(tokenHash);

            _context.Users.Add(user);
            await _context.SaveChangesAsync(CancellationToken.None);
            
            await LogActivityAsync(username, "USER_CREATED", adminUsername, $"Role: {roleId}, Tenant: {tenantId}, Status: Pending");
            
            return token; // Return plaintext token to Admin
        }

        public async Task<bool> ActivateUserAsync(string username, string token, string password)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserName == username);
            if (user == null) return false;

            if (user.State != UserState.Pending_Activation) return false;

            var tokenHash = ComputeHash(token);
            if (user.ActivationTokenHash != tokenHash) return false;

            // Activate
            var passwordHash = ComputeHash(password); 
            user.Activate(passwordHash);

            await _context.SaveChangesAsync(CancellationToken.None);
            await LogActivityAsync(username, "USER_ACTIVATED", username, "Account Activated");
            return true;
        }

        private static string ComputeHash(string input)
        {
            using var sha = SHA256.Create();
            var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(input));
            return Convert.ToBase64String(bytes);
        }

        public async Task ToggleUserStatusAsync(Guid userId, bool isActive, string adminUsername)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null) throw new Exception("User not found");

            user.ToggleStatus(isActive);
            await _context.SaveChangesAsync(CancellationToken.None);
            await LogActivityAsync(user.UserName, "STATUS_CHANGE", adminUsername, $"Active: {isActive}");
        }
        
        public async Task UpdateUserRoleAsync(Guid userId, Guid roleId, string adminUsername)
        {
             var user = await _context.Users.FindAsync(userId);
             if (user == null) throw new Exception("User not found");

             user.UpdateRole(roleId);
             await _context.SaveChangesAsync(CancellationToken.None);
             await LogActivityAsync(user.UserName, "ROLE_CHANGE", adminUsername, $"New Role: {roleId}");
        }

        public async Task<bool> AssignUserToSubAccountAsync(string username, Guid subAccountId)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserName == username);
            if (user == null) return false;

            var subAccount = await _context.SubAccounts.FindAsync(subAccountId);
            if (subAccount == null) return false;

            // Security Check: Ensure User and SubAccount are in the same Tenant
            if (user.TenantId != subAccount.TenantId) 
            {
               // Depending on policy, we might want to return false or throw.
               // For now, return false to indicate failure.
               return false;
            }

            user.AssignSubAccount(subAccountId);
            await _context.SaveChangesAsync(CancellationToken.None);
            
            await LogActivityAsync(username, "SUBACCOUNT_ASSIGN", null, $"Assigned to {subAccount.Name}");
            return true;
        }
    }
}
