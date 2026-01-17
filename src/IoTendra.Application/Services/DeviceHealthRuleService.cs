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
        private readonly Dictionary<string, ISensorRangeProvider> _rangeProviders;

        public DeviceHealthRuleService(IEnumerable<ISensorRangeProvider>? rangeProviders = null)
        {
            // Use provided providers or get from SensorHealthCheckService defaults
            var providers = rangeProviders ?? GetDefaultProviders();
            _rangeProviders = providers.ToDictionary(p => p.SensorType.ToLower(), p => p);
        }

        private static IEnumerable<ISensorRangeProvider> GetDefaultProviders()
        {
            return new ISensorRangeProvider[]
            {
                new TemperatureSensorRange(),
                new HumiditySensorRange(),
                new LightSensorRange(),
                new MotionSensorRange(),
                new PressureSensorRange(),
                new Co2SensorRange(),
                new SmokeSensorRange()
            };
        }

        public async Task CreateHealthRulesForDeviceAsync(Device device, IApplicationDbContext context)
        {
            var rulesToAdd = new List<AutomationRule>();

            // Offline detection rule
            rulesToAdd.Add(AutomationRule.CreateHealthCheckRule(device.Name, 5));

            // Anomaly detection rule (using strategy pattern - OCP compliant)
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
            var key = deviceType.ToLower();
            if (_rangeProviders.TryGetValue(key, out var provider))
            {
                return (provider.MinValue, provider.MaxValue);
            }
            return (-1, -1); // No range defined
        }
    }
}
