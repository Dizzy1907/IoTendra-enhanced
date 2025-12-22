using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Persistence
{
    public static class SeedHealthCheckRules
    {
        public static async Task SeedAsync(ApplicationDbContext context)
        {
            if (await context.AutomationRules.AnyAsync(r => r.IsSystemRule))
                return;

            var devices = await context.Devices.ToListAsync();
            var rulesToAdd = new List<AutomationRule>();

            foreach (var device in devices)
            {
                rulesToAdd.Add(AutomationRule.CreateHealthCheckRule(device.Name, 5));
                
                var (minValue, maxValue) = GetSensorValueRange(device.Type.ToString());
                if (minValue >= 0 && maxValue > 0)
                {
                    rulesToAdd.Add(AutomationRule.CreateAnomalyDetectionRule(device.Name, minValue, maxValue));
                }
            }

            if (rulesToAdd.Any())
            {
                await context.AutomationRules.AddRangeAsync(rulesToAdd);
                await context.SaveChangesAsync();
            }
        }

        private static (double min, double max) GetSensorValueRange(string deviceType)
        {
            return deviceType.ToLower() switch
            {
                "temperature" => (-50, 150),
                "humidity" => (0, 100),
                "light" => (0, 100000),
                "motion" => (0, 1),
                "pressure" => (300, 1100),
                "co2" => (0, 5000),
                "smoke" => (0, 1000),
                _ => (-1, -1)
            };
        }
    }
}
