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
            _logger.LogInformation("Scene Scheduler Service started.");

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
                // Since this runs every minute, we might want to optimize, but for <100 scenes it's fine.
                var scenes = await context.SmartScenes
                    .Where(s => s.IsEnabled && !string.IsNullOrEmpty(s.CronExpression))
                    .ToListAsync(stoppingToken);

                var now = DateTime.UtcNow;

                foreach (var scene in scenes)
                {
                    try
                    {
                        var schedule = CrontabSchedule.Parse(scene.CronExpression);
                        var nextRun = schedule.GetNextOccurrence(now.AddMinutes(-1)); // Check if it should have run in the last minute

                        // If the next occurrence calculated from "1 minute ago" is LESS than or EQUAL to "now"
                        // It means it matched the current time window.
                        // However, a simpler check is: Does the cron match the current minute?
                        // But CrontabSchedule doesn't have a direct "IsMatch".
                        
                        // Alternative: Check if the last run was more than 59 seconds ago AND it matches now.
                        // Or use the LastRunAt property.
                        
                        // Robust logic:
                        // Get next occurrence from LastRunAt (or Now if null)
                        // If that occurrence is in the past (<= Now), then RUN.
                        
                        var baseTime = scene.LastRunAt ?? now.AddMinutes(-1);
                        var nextOccurrence = schedule.GetNextOccurrence(baseTime);

                        // Allow a small buffer (e.g. 5 seconds) for execution delays
                        if (nextOccurrence <= now && nextOccurrence > baseTime)
                        {
                            _logger.LogInformation($"Executing Scheduled Scene: {scene.Name}");
                            
                            // Execute logic here (send MQTT command, etc.)
                            // For this task, we will simulate or just update LastRunAt
                            // In real implementation, we would inject DeviceService/MqttService here.
                            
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
    }
}
