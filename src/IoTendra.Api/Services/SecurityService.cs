using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Services
{
    public class SecurityService : ISecurityService
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditRepository;
        private readonly IoTendra.Application.Common.Services.ISecureTokenGenerator _tokenGenerator;
        private readonly IPasswordHasher _passwordHasher;
        private readonly IPasswordValidator _passwordValidator;

        public SecurityService(
            IApplicationDbContext context,
            IAuditLogRepository auditRepository,
            IoTendra.Application.Common.Services.ISecureTokenGenerator tokenGenerator,
            IPasswordHasher passwordHasher,
            IPasswordValidator passwordValidator)
        {
            _context = context;
            _auditRepository = auditRepository;
            _tokenGenerator = tokenGenerator;
            _passwordHasher = passwordHasher;
            _passwordValidator = passwordValidator;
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
            
            // Generate Activation Token using secure generator
            var token = _tokenGenerator.GenerateActivationToken();
            
            // Hash and Store using PBKDF2 with salt
            var tokenHash = _tokenGenerator.HashToken(token);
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

            // Verify token using secure token generator (timing-safe)
            if (string.IsNullOrEmpty(user.ActivationTokenHash) || 
                !_tokenGenerator.VerifyToken(token, user.ActivationTokenHash))
            {
                return false;
            }

            // Validate password strength (using injected validator - DIP compliant)
            if (!_passwordValidator.IsStrong(password))
            {
                throw new InvalidOperationException(_passwordValidator.GetRequirementsMessage());
            }

            // Activate with hashed password (using injected hasher - DIP compliant)
            var passwordHash = _passwordHasher.Hash(password);
            user.Activate(passwordHash);

            await _context.SaveChangesAsync(CancellationToken.None);
            await LogActivityAsync(username, "USER_ACTIVATED", username, "Account Activated");
            return true;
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
