using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Interface for security-related operations.
    /// Dependency Inversion: High-level modules depend on abstractions.
    /// </summary>
    public interface ISecurityService
    {
        Task LogActivityAsync(string username, string eventType, string? actor = null, string? details = null);
        Task<List<AuditLog>> GetAuditLogsAsync(int count = 100);
        Task<List<User>> GetUsersAsync();
        Task<string> CreateUserAsync(string username, string email, Guid tenantId, Guid roleId, string adminUsername);
        Task<bool> ActivateUserAsync(string username, string token, string password);
        Task ToggleUserStatusAsync(Guid userId, bool isActive, string adminUsername);
        Task UpdateUserRoleAsync(Guid userId, Guid roleId, string adminUsername);
        Task<bool> AssignUserToSubAccountAsync(string username, Guid subAccountId);
    }
}
