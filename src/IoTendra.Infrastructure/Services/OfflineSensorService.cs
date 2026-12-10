using System.Collections.Concurrent;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>Once a minute: alerts for sensors that went quiet.</summary>
    public class OfflineSensorService : BackgroundService
    {
        // After a start the boards need a moment to report, so nothing is called silent before this.
        private static readonly TimeSpan Grace = TimeSpan.FromMinutes(5);
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<OfflineSensorService> _logger;

        public OfflineSensorService(IServiceScopeFactory scopes, ILogger<OfflineSensorService> logger)
        {
            _scopes = scopes;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            var started = DateTime.UtcNow;
            var reported = new ConcurrentDictionary<Guid, DateTime>();
            while (!stoppingToken.IsCancellationRequested)
            {
                try { await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken); }
                catch (OperationCanceledException) { return; }
                if (DateTime.UtcNow - started < Grace) continue;

                try
                {
                    using var scope = _scopes.CreateScope();
                    var engine = scope.ServiceProvider.GetRequiredService<RuleEngineService>();
                    await OfflineSensors.CheckAsync(scope.ServiceProvider.GetRequiredService<IApplicationDbContext>(),
                        scope.ServiceProvider.GetRequiredService<INotificationService>(), reported, DateTime.UtcNow, stoppingToken,
                        (device, message) => engine.SendOfflineToEveryoneAsync(device, message, stoppingToken));
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Checking for silent sensors failed");
                }
            }
        }
    }
}
