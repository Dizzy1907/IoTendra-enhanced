using IoTendra.Domain.Entities;
using System.Text.Json;

namespace IoTendra.Application.Services
{
    public interface ISensorHealthCheckService
    {
        bool IsSensorHealthy(Device device, DateTime lastReadingTime);
        bool IsValueAnomaly(double value, double minValue, double maxValue);
        List<AutomationRule> GenerateDefaultHealthRules(Device device);
    }

    public class SensorHealthCheckService : ISensorHealthCheckService
    {
        private readonly int _maxInactiveMinutes = 5;

        public bool IsSensorHealthy(Device device, DateTime lastReadingTime)
        {
            var timeSinceLastReading = DateTime.UtcNow - lastReadingTime;
            return timeSinceLastReading.TotalMinutes <= _maxInactiveMinutes;
        }

        public bool IsValueAnomaly(double value, double minValue, double maxValue)
        {
            return value < minValue || value > maxValue;
        }

        public List<AutomationRule> GenerateDefaultHealthRules(Device device)
        {
            var rules = new List<AutomationRule>();

            // Health check rule - sensor offline detection
            rules.Add(AutomationRule.CreateHealthCheckRule(device.Name, _maxInactiveMinutes));

            // Anomaly detection rules based on device type
            var (minValue, maxValue) = GetSensorValueRange(device.Type.ToString());
            if (minValue >= 0 && maxValue > 0)
            {
                rules.Add(AutomationRule.CreateAnomalyDetectionRule(device.Name, minValue, maxValue));
            }

            return rules;
        }

        private (double min, double max) GetSensorValueRange(string deviceType)
        {
            return deviceType.ToLower() switch
            {
                "temperature" => (-50, 150),      // -50°C to 150°C
                "humidity" => (0, 100),           // 0% to 100%
                "light" => (0, 100000),           // 0 to 100000 lux
                "motion" => (0, 1),               // 0 or 1
                "pressure" => (300, 1100),        // 300 to 1100 hPa
                "co2" => (0, 5000),               // 0 to 5000 ppm
                "smoke" => (0, 1000),             // 0 to 1000 ppm
                _ => (-1, -1)                     // No range defined
            };
        }
    }
}
