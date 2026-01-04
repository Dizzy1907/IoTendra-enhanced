using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;

namespace IoTendra.Infrastructure.Services
{
    public class UserManagementService
    {
        private readonly IApplicationDbContext _context;

        public UserManagementService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<UserSelectionDto>> GetAvailableUsersAsync()
        {
            var users = await _context.Users
                .Include(u => u.UserRole)
                .Include(u => u.Tenant)
                .Include(u => u.SubAccount)
                .Where(u => u.State == UserState.Active)
                .OrderBy(u => u.UserRole.Name)
                .ThenBy(u => u.UserName)
                .ToListAsync();

            return users.Select(u => new UserSelectionDto
            {
                Id = u.Id,
                UserName = u.UserName,
                Email = u.Email,
                RoleName = u.UserRole?.Name ?? "Unknown",
                TenantName = u.Tenant?.Name ?? "Unknown",
                SubAccountName = u.SubAccount?.Name,
                IsManager = u.UserRole?.Name == "Manager",
                ParentUserId = u.CreatedBy
            }).ToList();
        }

        public async Task<UserSelectionDto?> CreateSubAccountAsync(Guid managerId, CreateSubAccountRequest request)
        {
            var manager = await _context.Users
                .Include(u => u.UserRole)
                .Include(u => u.Tenant)
                .FirstOrDefaultAsync(u => u.Id == managerId && u.UserRole.Name == "Manager");

            if (manager == null) return null;

            var operatorRole = await _context.Roles.FirstOrDefaultAsync(r => r.Name == "Operator");
            if (operatorRole == null) return null;

            var newUser = new User(request.UserName, request.Email, manager.TenantId, operatorRole.Id, managerId);
            newUser.SetPassword(HashPassword(request.Password));
            if (manager.SubAccountId.HasValue)
            {
                newUser.AssignSubAccount(manager.SubAccountId.Value);
            }

            _context.Users.Add(newUser);
            await _context.SaveChangesAsync(CancellationToken.None);

            return new UserSelectionDto
            {
                Id = newUser.Id,
                UserName = newUser.UserName,
                Email = newUser.Email,
                RoleName = operatorRole.Name,
                TenantName = manager.Tenant?.Name ?? "Unknown",
                SubAccountName = manager.SubAccount?.Name,
                IsManager = false,
                ParentUserId = managerId
            };
        }

        private static string HashPassword(string password)
        {
            using var sha = SHA256.Create();
            var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(password));
            return Convert.ToBase64String(bytes);
        }
    }

    public class UserSelectionDto
    {
        public Guid Id { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string RoleName { get; set; } = string.Empty;
        public string TenantName { get; set; } = string.Empty;
        public string? SubAccountName { get; set; }
        public bool IsManager { get; set; }
        public Guid? ParentUserId { get; set; }
    }

    public class CreateSubAccountRequest
    {
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }
}