using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>
    /// Makes the reading index (retrying until MongoDB is there) and once a day deletes old readings, activity-log entries
    /// and notifications, so none of them grows without end.
    /// shortcut: fixed times (readings and notifications 90 days, log 180 days); put them in settings if someone needs longer charts.
    /// </summary>
    public class DataMaintenanceService : BackgroundService
    {
        private static readonly TimeSpan Readings = TimeSpan.FromDays(90);
        private static readonly TimeSpan Log = TimeSpan.FromDays(180);
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<DataMaintenanceService> _logger;

        public DataMaintenanceService(IServiceScopeFactory scopes, ILogger<DataMaintenanceService> logger)
        {
            _scopes = scopes;
            _logger = logger;
        }

        public static Task<int> DeleteOldNotificationsAsync(IApplicationDbContext db, DateTime nowUtc, CancellationToken cancellationToken)
        {
            var oldest = nowUtc - Readings;
            return db.Notifications.Where(n => n.CreatedAt < oldest).ExecuteDeleteAsync(cancellationToken);
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            var indexed = false;
            DateTime? lastCleanup = null;
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    using var scope = _scopes.CreateScope();
                    var readings = scope.ServiceProvider.GetRequiredService<ISensorReadingRepository>();
                    if (!indexed)
                    {
                        await readings.EnsureIndexesAsync(stoppingToken);
                        indexed = true;
                    }
                    if (lastCleanup == null || DateTime.UtcNow - lastCleanup >= TimeSpan.FromDays(1))
                    {
                        var removed = await readings.DeleteOlderThanAsync(DateTime.UtcNow - Readings, stoppingToken);
                        var log = await scope.ServiceProvider.GetRequiredService<IAuditLogRepository>().DeleteOlderThanAsync(DateTime.UtcNow - Log, stoppingToken);
                        await DeleteOldNotificationsAsync(scope.ServiceProvider.GetRequiredService<IApplicationDbContext>(), DateTime.UtcNow, stoppingToken);
                        lastCleanup = DateTime.UtcNow;
                        _logger.LogInformation("Cleanup: {Readings} old readings and {Log} old log entries deleted", removed, log);
                    }
                }
                catch (OperationCanceledException) { return; }
                catch (Exception ex)
                {
                    _logger.LogWarning("Database maintenance will be tried again in a minute: {Error}", ex.Message);
                }

                try { await Task.Delay(indexed ? TimeSpan.FromHours(1) : TimeSpan.FromMinutes(1), stoppingToken); }
                catch (OperationCanceledException) { return; }
            }
        }
    }
}
