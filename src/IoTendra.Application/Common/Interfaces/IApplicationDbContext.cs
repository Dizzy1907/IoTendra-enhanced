using Microsoft.EntityFrameworkCore;
using IoTendra.Domain.Entities;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface IApplicationDbContext
    {
        DbSet<Device> Devices { get; }
        DbSet<SensorReading> SensorReadings { get; }
        DbSet<AutomationRule> AutomationRules { get; }
        DbSet<User> Users { get; }
        DbSet<AuditLog> AuditLogs { get; }

        Task<int> SaveChangesAsync(CancellationToken cancellationToken);
    }
}
