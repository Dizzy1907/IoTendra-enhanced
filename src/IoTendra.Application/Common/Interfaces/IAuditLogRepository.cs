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
        /// Gets audit logs for a specific user.
        /// </summary>
        Task<IEnumerable<AuditLog>> GetByUsernameAsync(string username, int limit = 100, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets audit logs by event type.
        /// </summary>
        Task<IEnumerable<AuditLog>> GetByEventTypeAsync(string eventType, int limit = 100, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets audit logs within a time range.
        /// </summary>
        Task<IEnumerable<AuditLog>> GetByTimeRangeAsync(DateTime from, DateTime to, int limit = 1000, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets recent audit logs.
        /// </summary>
        Task<IEnumerable<AuditLog>> GetRecentAsync(int limit = 50, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Deletes audit logs older than the specified date.
        /// </summary>
        Task<long> DeleteOlderThanAsync(DateTime olderThan, CancellationToken cancellationToken = default);
    }
}
