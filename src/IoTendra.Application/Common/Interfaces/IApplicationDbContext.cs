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
        
        // Note: SensorReadings and AuditLogs are now in MongoDB
        // Use ISensorReadingRepository and IAuditLogRepository instead

        Task<int> SaveChangesAsync(CancellationToken cancellationToken);
    }
}
