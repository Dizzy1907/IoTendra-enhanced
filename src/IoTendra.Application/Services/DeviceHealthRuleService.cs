using IoTendra.Domain.Entities;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Application.Services
{
    public interface IDeviceHealthRuleService
    {
        Task CreateHealthRulesForDeviceAsync(Device device, IApplicationDbContext context);
    }

    public class DeviceHealthRuleService : IDeviceHealthRuleService
    {
        public async Task CreateHealthRulesForDeviceAsync(Device device, IApplicationDbContext context)
        {
            var rulesToAdd = new List<AutomationRule>();

            // Offline detection rule
            rulesToAdd.Add(AutomationRule.CreateHealthCheckRule(device.Name, 5));

            // Anomaly detection rule
            var (minValue, maxValue) = GetSensorValueRange(device.Type.ToString());
            if (minValue >= 0 && maxValue > 0)
            {
                rulesToAdd.Add(AutomationRule.CreateAnomalyDetectionRule(device.Name, minValue, maxValue));
            }

            foreach (var rule in rulesToAdd)
            {
                context.AutomationRules.Add(rule);
            }

            await context.SaveChangesAsync(default);
        }

        private (double min, double max) GetSensorValueRange(string deviceType)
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
