
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using System;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Infrastructure.Services
{
    public class SmartSceneExecutorService : ISmartSceneExecutor
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<SmartSceneExecutorService> _logger;

        public SmartSceneExecutorService(IServiceScopeFactory scopeFactory, ILogger<SmartSceneExecutorService> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        public async Task EvaluateSensorReadingAsync(string deviceName, double value, string unit)
        {
            try 
            {
                using var scope = _scopeFactory.CreateScope();
                var context = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

                // 1. Get Device Details to know Room and Type
                var device = await context.Devices.FirstOrDefaultAsync(d => d.Name == deviceName);
                if (device == null || string.IsNullOrEmpty(device.Room)) return;

                // 2. Load Active Complex Scenes
                // Note: Loading all might be heavy in production, but fine for prototype.
                var activeScenes = await context.SmartScenes
                    .Where(s => s.IsEnabled && s.ConfigJson != null)
                    .ToListAsync();

                foreach (var scene in activeScenes)
                {
                    SmartSceneConfig? config = null;
                    try 
                    {
                        config = JsonSerializer.Deserialize<SmartSceneConfig>(scene.ConfigJson!);
                    }
                    catch { continue; }

                    if (config == null || config.Triggers == null) continue;

                    bool sceneTriggered = false;

                    foreach (var trigger in config.Triggers)
                    {
                        // Match Room
                        if (trigger.Room != device.Room) continue;

                        // Match Sensor Type (Simple substring check as convention)
                        // Trigger.SensorType e.g. "Motion". Device.Name e.g. "Garage Motion Sensor"
                        bool typeMatch = device.Name.Contains(trigger.SensorType, StringComparison.OrdinalIgnoreCase)
                                         || (device.MqttTopic != null && device.MqttTopic.Contains(trigger.SensorType, StringComparison.OrdinalIgnoreCase));
                        
                        if (!typeMatch) continue;

                        // Match Condition
                        if (CheckCondition(trigger.Condition, value))
                        {
                            _logger.LogInformation($"⚡ SCENE TRIGGERED: {scene.Name} by {deviceName} Value: {value}");
                            
                            foreach (var action in trigger.Actions)
                            {
                                await ExecuteActionAsync(action, trigger.Room, context);
                            }
                            sceneTriggered = true;
                        }
                    }

                    if (sceneTriggered)
                    {
                        scene.MarkAsRun();
                    }
                }

                await context.SaveChangesAsync(CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error in SmartSceneExecutor: {ex.Message}");
            }
        }

        public async Task ExecuteScheduledScenesAsync(DateTime currentTime)
        {
            // Placeholder for Cron Job logic
            // Ideally use NCrontab to check matching schedules
            await Task.CompletedTask;
        }

        private bool CheckCondition(string condition, double value)
        {
            // Simple Logic Parser
            // "DETECTED" -> Value > 0 (for Motion)
            // "> 25"
            // "< 10"
            
            if (condition == "DETECTED") return value > 0;
            if (condition == "NOT_DETECTED") return value == 0; // or < 1

            if (condition.StartsWith(">"))
            {
                if (double.TryParse(condition.Substring(1), out var threshold))
                    return value > threshold;
            }
            if (condition.StartsWith("<"))
            {
                if (double.TryParse(condition.Substring(1), out var threshold))
                    return value < threshold;
            }

            return false;
        }

        private async Task ExecuteActionAsync(SceneAction action, string room, IApplicationDbContext context)
        {
            // Find target device in room
            // Action.TargetDeviceType e.g. "Light"
            var targetDevice = await context.Devices
                .Where(d => d.Room == room && d.Name.Contains(action.TargetDeviceType))
                .FirstOrDefaultAsync();

            if (targetDevice != null)
            {
                _logger.LogInformation($"🚀 EXECUTING ACTION: {action.Command} on {targetDevice.Name} ({action.Value})");
                // TODO: Publish MQTT Command
            }
            else
            {
                _logger.LogWarning($"Action Target Not Found: {action.TargetDeviceType} in {room}");
            }
        }
    }
}
