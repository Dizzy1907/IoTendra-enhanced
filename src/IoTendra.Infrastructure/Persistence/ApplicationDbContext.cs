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
        public DbSet<Tenant> Tenants { get; set; } = null!;
        public DbSet<SubAccount> SubAccounts { get; set; } = null!;
        public DbSet<RoleTemplate> RoleTemplates { get; set; } = null!;

        public DbSet<Device> Devices { get; set; } = null!;
        public DbSet<AutomationRule> AutomationRules { get; set; } = null!;
        public DbSet<User> Users { get; set; } = null!;
        
        // New role-based authorization entities
        public DbSet<Role> Roles { get; set; } = null!;
        public DbSet<Permission> Permissions { get; set; } = null!;
        public DbSet<RolePermission> RolePermissions { get; set; } = null!;
        public DbSet<EmailVerificationOtp> EmailVerificationOtps { get; set; } = null!;
        public DbSet<SecurityEmail> SecurityEmails { get; set; } = null!;
        public DbSet<SmartScene> SmartScenes { get; set; } = null!;
        public DbSet<Notification> Notifications { get; set; } = null!;
        public DbSet<PushSubscription> PushSubscriptions { get; set; } = null!;

        // Note: SensorReading and AuditLog moved to MongoDB
        // Use ISensorReadingRepository and IAuditLogRepository instead

        /// <summary>
        /// Marks an entity as modified (DIP-compliant abstraction over EntityState).
        /// </summary>
        public void MarkAsModified<TEntity>(TEntity entity) where TEntity : class
        {
            Entry(entity).State = EntityState.Modified;
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Ignore<BaseEvent>();

            // Tenant Configurations
            modelBuilder.Entity<Tenant>()
                .HasMany(t => t.Users)
                .WithOne(u => u.Tenant)
                .HasForeignKey(u => u.TenantId)
                .OnDelete(DeleteBehavior.Cascade); // Deleting tenant deletes users

            modelBuilder.Entity<Tenant>()
                .HasMany(t => t.SubAccounts)
                .WithOne(s => s.Tenant)
                .HasForeignKey(s => s.TenantId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<SubAccount>()
                .HasMany(s => s.Users)
                .WithOne(u => u.SubAccount)
                .HasForeignKey(u => u.SubAccountId)
                .OnDelete(DeleteBehavior.Restrict); // Don't cascade delete users if subaccount deleted, maybe Just set null? 
                                                    // Actually Restrict is safer, or SetNull if nullable. 
                                                    // SubAccountId is nullable in User.cs, so SetNull is better but EF Core defaults vary.
                                                    // Let's stick to Restrict or NoAction to be safe, or ClientSetNull.

            // User Configurations
            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique();
            
            modelBuilder.Entity<User>()
                .HasIndex(u => new { u.TenantId, u.UserName })
                .IsUnique();

            // Device Configurations
            modelBuilder.Entity<Device>()
                .HasIndex(d => d.SerialNumber)
                .IsUnique();

            modelBuilder.Entity<Device>()
                .HasOne(d => d.Tenant)
                .WithMany() // No navigation property on Tenant side required for now
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.Cascade); // If Tenant is deleted, delete their devices? Or SetNull? 
                                                   // Real world: Devices are physical. But for SaaS logic, if tenant goes, data goes.

            modelBuilder.Entity<Device>()
                .HasOne(d => d.SubAccount)
                .WithMany()
                .HasForeignKey(d => d.SubAccountId)
                .OnDelete(DeleteBehavior.SetNull); // If SubAccount (Room) is deleted, Device just becomes unassigned in the Tenant.

            // PushSubscription Configurations
            modelBuilder.Entity<PushSubscription>()
                .HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade); // If User is deleted, delete their push subscriptions

            modelBuilder.Entity<PushSubscription>()
                .HasIndex(p => p.Endpoint)
                .IsUnique(); // Each endpoint should be unique

            base.OnModelCreating(modelBuilder);
        }
    }
}
