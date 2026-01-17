using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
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

        public SceneSchedulerService(IServiceProvider serviceProvider, ILogger<SceneSchedulerService> logger)
        {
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
                        var baseTime = scene.LastRunAt ?? now.AddHours(-24); // Look back 24 hours if never run
                        var nextOccurrence = schedule.GetNextOccurrence(baseTime);

                        // Scene should run if:
                        // 1. Next occurrence is in the past (or now)
                        // 2. It hasn't run yet OR last run was before the next occurrence
                        var shouldRun = nextOccurrence <= now && 
                                       (scene.LastRunAt == null || scene.LastRunAt < nextOccurrence);

                        if (shouldRun)
                        {
                            _logger.LogInformation($"⏰ Executing Scheduled Scene: {scene.Name} (Scheduled: {nextOccurrence:HH:mm}, Now: {now:HH:mm})");
                            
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

                var config = System.Text.Json.JsonSerializer.Deserialize<SceneConfig>(scene.ConfigJson, new System.Text.Json.JsonSerializerOptions 
                { 
                    PropertyNameCaseInsensitive = true 
                });
                if (config?.Triggers == null || config.Triggers.Count == 0)
                {
                    _logger.LogWarning($"Scene {scene.Name} has no triggers");
                    return;
                }

                // Execute all actions from all triggers
                foreach (var trigger in config.Triggers)
                {
                    if (trigger.Actions == null) continue;

                    _logger.LogInformation($"Processing trigger with {trigger.Actions.Count} actions");

                    foreach (var action in trigger.Actions)
                    {
                        try
                        {
                            if (string.IsNullOrEmpty(action.DeviceName))
                            {
                                _logger.LogWarning($"❌ Action has empty DeviceName");
                                continue;
                            }
                            
                            _logger.LogDebug($"Looking for device: '{action.DeviceName}'");
                            
                            var device = await context.Devices
                                .FirstOrDefaultAsync(d => d.Name == action.DeviceName, cancellationToken);

                            if (device == null)
                            {
                                _logger.LogWarning($"❌ Device '{action.DeviceName}' not found");
                                continue;
                            }

                            bool shouldActivate = action.TargetState == "ON";
                            
                            if (device.IsActive != shouldActivate)
                            {
                                if (shouldActivate)
                                {
                                    device.UpdateLastSeen();
                                    _logger.LogInformation($"✅ Scene {scene.Name}: Activated {device.Name}");
                                }
                                else
                                {
                                    device.Deactivate();
                                    _logger.LogInformation($"❌ Scene {scene.Name}: Deactivated {device.Name}");
                                }
                            }
                        }
                        catch (Exception ex)
                        {
                            _logger.LogError(ex, $"Failed to execute action");
                        }
                    }
                }
                
                // Save all device state changes
                await context.SaveChangesAsync(cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"Failed to execute scene {scene.Name}");
            }
        }

        // Helper classes for JSON deserialization
        private class SceneConfig
        {
            public List<SceneTrigger>? Triggers { get; set; }
        }

        private class SceneTrigger
        {
            public List<SceneAction>? Actions { get; set; }
        }

        private class SceneAction
        {
            public string DeviceName { get; set; } = string.Empty;
            public string TargetState { get; set; } = string.Empty;
        }
    }
}
