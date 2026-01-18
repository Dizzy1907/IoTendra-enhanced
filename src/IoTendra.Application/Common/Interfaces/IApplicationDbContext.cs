using Microsoft.EntityFrameworkCore;
using IoTendra.Domain.Entities;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Database context interface for SQLite (reference/config data).
    /// High-frequency data (SensorReading, AuditLog) is handled by MongoDB repositories.
    /// </summary>
    public interface IApplicationDbContext
    {
        DbSet<Device> Devices { get; }
        DbSet<AutomationRule> AutomationRules { get; }
        DbSet<User> Users { get; }
        DbSet<Tenant> Tenants { get; }
        DbSet<SubAccount> SubAccounts { get; }
        DbSet<RoleTemplate> RoleTemplates { get; }
        
        // New role-based authorization entities
        DbSet<Role> Roles { get; }
        DbSet<Permission> Permissions { get; }
        DbSet<RolePermission> RolePermissions { get; }
        DbSet<EmailVerificationOtp> EmailVerificationOtps { get; }
        DbSet<SecurityEmail> SecurityEmails { get; }
        DbSet<SmartScene> SmartScenes { get; }
        DbSet<Notification> Notifications { get; }
        DbSet<PushSubscription> PushSubscriptions { get; }

        // Note: SensorReadings and AuditLogs are now in MongoDB
        // Use ISensorReadingRepository and IAuditLogRepository instead

        Task<int> SaveChangesAsync(CancellationToken cancellationToken);

        /// <summary>
        /// Marks an entity as modified to ensure changes are persisted.
        /// Abstracts EntityState.Modified to avoid runtime type checking.
        /// </summary>
        void MarkAsModified<TEntity>(TEntity entity) where TEntity : class;
    }
}
