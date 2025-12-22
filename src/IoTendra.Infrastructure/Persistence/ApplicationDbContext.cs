using System.Reflection;
using Microsoft.EntityFrameworkCore;
using IoTendra.Domain.Entities;
using IoTendra.Domain.Common;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Infrastructure.Persistence
{
    /// <summary>
    /// EF Core database context for SQLite (reference/config data).
    /// High-frequency data (SensorReading, AuditLog) is stored in MongoDB.
    /// </summary>
    public class ApplicationDbContext : DbContext, IApplicationDbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        // Reference/Config data - kept in SQLite for ACID guarantees
        public DbSet<Device> Devices { get; set; } = null!;
        public DbSet<AutomationRule> AutomationRules { get; set; } = null!;
        public DbSet<User> Users { get; set; } = null!;

        // Note: SensorReading and AuditLog moved to MongoDB
        // Use ISensorReadingRepository and IAuditLogRepository instead

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Ignore<BaseEvent>();

            // Email benzersiz olsun
            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique();

            base.OnModelCreating(modelBuilder);
        }
    }
}
