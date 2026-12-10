using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Repository interface for audit log operations.
    /// Implemented with MongoDB for optimal write performance.
    /// </summary>
    public interface IAuditLogRepository
    {
        /// <summary>
        /// Inserts a new audit log entry.
        /// </summary>
        Task InsertAsync(AuditLog auditLog, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Newest entries first. Every filter given is applied before the limit; the username matches any part, in any case.
        /// </summary>
        Task<IEnumerable<AuditLog>> FindAsync(string? eventType = null, string? username = null, DateTime? from = null, DateTime? to = null, int limit = 100, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Deletes audit logs older than the specified date.
        /// </summary>
        Task<long> DeleteOlderThanAsync(DateTime olderThan, CancellationToken cancellationToken = default);
    }
}
