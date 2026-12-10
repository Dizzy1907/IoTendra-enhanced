using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NCrontab;

namespace IoTendra.Infrastructure.Services
{
    public class SceneSchedulerService : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<SceneSchedulerService> _logger;

        private readonly TimeZoneInfo _homeZone;

        public SceneSchedulerService(IServiceProvider serviceProvider, ILogger<SceneSchedulerService> logger, IConfiguration configuration)
        {
            var zoneId = configuration["HomeTimeZone"];
            _homeZone = string.IsNullOrWhiteSpace(zoneId) ? TimeZoneInfo.Local : TimeZoneInfo.FindSystemTimeZoneById(zoneId);
            _serviceProvider = serviceProvider;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("⏰ Scene Scheduler Service started. Checking scenes every minute.");

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await CheckAndExecuteScenesAsync(stoppingToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error occurred while executing scheduled scenes.");
                }

                // Wait for the next minute start to align with cron precision (roughly)
                // or just wait 1 minute.
                await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
            }
        }

        private async Task CheckAndExecuteScenesAsync(CancellationToken stoppingToken)
        {
            using (var scope = _serviceProvider.CreateScope())
            {
                var context = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
                
                // We need to fetch all enabled scenes with a schedule
                var scenes = await context.SmartScenes
                    .Where(s => s.IsEnabled && !string.IsNullOrEmpty(s.CronExpression))
                    .ToListAsync(stoppingToken);

                var now = DateTime.UtcNow;
                _logger.LogDebug($"⏰ Checking {scenes.Count} scheduled scenes at {now:yyyy-MM-dd HH:mm:ss} UTC");

                foreach (var scene in scenes)
                {
                    try
                    {
                        _logger.LogDebug($"⏰ Scene '{scene.Name}': Cron='{scene.CronExpression}', LastRun={scene.LastRunAt?.ToString("yyyy-MM-dd HH:mm:ss") ?? "Never"}");
                        
                        var schedule = CrontabSchedule.Parse(scene.CronExpression);
                        
                        // Check if scene should run now
                        // If LastRunAt is null, check if it should run in current minute
                        // If LastRunAt exists, check if next occurrence has passed
                        if (IsDue(schedule, scene.LastRunAt, now, _homeZone))
                        {
                            _logger.LogInformation($"⏰ Executing Scheduled Scene: {scene.Name} (Now: {now:HH:mm} UTC)");
                            
                            // Execute scene actions
                            await ExecuteSceneAsync(scene, scope, stoppingToken);
                            
                            scene.MarkAsRun();
                            await context.SaveChangesAsync(stoppingToken); // Update LastRunAt immediately
                        }
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, $"Failed to process scene {scene.Name}");
                    }
                }
            }
        }

        /// <summary>
        /// The cron is in the home's local time; last run and now are UTC. A scene runs only when its time came in the last 5 minutes:
        /// not hours late after the server was off, and not at once for a time that had passed when the scene was made or enabled.
        /// </summary>
        public static bool IsDue(CrontabSchedule schedule, DateTime? lastRunUtc, DateTime nowUtc, TimeZoneInfo zone)
        {
            DateTime Local(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), zone);
            var windowStart = nowUtc.AddMinutes(-5);
            var after = lastRunUtc is DateTime last && DateTime.SpecifyKind(last, DateTimeKind.Utc) > windowStart ? last : windowStart;
            return schedule.GetNextOccurrence(Local(after)) <= Local(nowUtc);
        }

        private async Task ExecuteSceneAsync(SmartScene scene, IServiceScope scope, CancellationToken cancellationToken)
        {
            try
            {
                var context = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

                // Parse the scene's ConfigJson to get actions
                if (string.IsNullOrEmpty(scene.ConfigJson))
                {
                    _logger.LogWarning($"Scene {scene.Name} has no config");
                    return;
                }

                var config = System.Text.Json.JsonSerializer.Deserialize<IoTendra.Application.DTOs.SmartSceneConfig>(scene.ConfigJson, new System.Text.Json.JsonSerializerOptions 
                { 
                    PropertyNameCaseInsensitive = true 
                });
                if (config?.Triggers == null || config.Triggers.Count == 0)
                {
                    _logger.LogWarning($"Scene {scene.Name} has no triggers");
                    return;
                }

                var devices = scope.ServiceProvider.GetRequiredService<IDeviceCommands>();
                var running = new List<Task>();
                foreach (var action in config.Triggers.SelectMany(t => t.Actions ?? new()))
                {
                    // Only on/off actions switch a device.
                    if (action.TargetState is not ("ON" or "OFF") || action.ActionType is not ("" or null or "SET_STATE")) continue;

                    var hasId = Guid.TryParse(action.DeviceId, out var id);
                    var device = await context.Devices.AsNoTracking().FirstOrDefaultAsync(
                        d => hasId ? d.Id == id : d.Name == action.DeviceName, cancellationToken);
                    if (device == null)
                    {
                        _logger.LogWarning("Scene {Scene}: device {Device} not found", scene.Name, action.DeviceName);
                        continue;
                    }
                    running.Add(devices.RunAutomationAsync(device.Id, action.TargetState == "ON", scene.Name));
                }
                await Task.WhenAll(running); // all at once, so one silent board does not delay the others
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"Failed to execute scene {scene.Name}");
            }
        }
    }
}
