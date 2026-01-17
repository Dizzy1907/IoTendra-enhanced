using IoTendra.Domain.Entities;

namespace IoTendra.Application.Services
{
    public interface ISensorHealthCheckService
    {
        bool IsSensorHealthy(Device device, DateTime lastReadingTime);
        bool IsValueAnomaly(double value, double minValue, double maxValue);
        List<AutomationRule> GenerateDefaultHealthRules(Device device);
    }

    /// <summary>
    /// Strategy interface for sensor value ranges (Open/Closed Principle).
    /// New sensor types can be added by implementing this interface.
    /// </summary>
    public interface ISensorRangeProvider
    {
        string SensorType { get; }
        double MinValue { get; }
        double MaxValue { get; }
    }

    /// <summary>
    /// Default sensor range providers. Add new classes for new sensor types.
    /// </summary>
    public class TemperatureSensorRange : ISensorRangeProvider
    {
        public string SensorType => "temperature";
        public double MinValue => -50;  // -50°C
        public double MaxValue => 150;  // 150°C
    }

    public class HumiditySensorRange : ISensorRangeProvider
    {
        public string SensorType => "humidity";
        public double MinValue => 0;    // 0%
        public double MaxValue => 100;  // 100%
    }

    public class LightSensorRange : ISensorRangeProvider
    {
        public string SensorType => "light";
        public double MinValue => 0;      // 0 lux
        public double MaxValue => 100000; // 100000 lux
    }

    public class MotionSensorRange : ISensorRangeProvider
    {
        public string SensorType => "motion";
        public double MinValue => 0;
        public double MaxValue => 1;
    }

    public class PressureSensorRange : ISensorRangeProvider
    {
        public string SensorType => "pressure";
        public double MinValue => 300;  // 300 hPa
        public double MaxValue => 1100; // 1100 hPa
    }

    public class Co2SensorRange : ISensorRangeProvider
    {
        public string SensorType => "co2";
        public double MinValue => 0;    // 0 ppm
        public double MaxValue => 5000; // 5000 ppm
    }

    public class SmokeSensorRange : ISensorRangeProvider
    {
        public string SensorType => "smoke";
        public double MinValue => 0;    // 0 ppm
        public double MaxValue => 1000; // 1000 ppm
    }

    public class SensorHealthCheckService : ISensorHealthCheckService
    {
        private readonly int _maxInactiveMinutes = 5;
        private readonly Dictionary<string, ISensorRangeProvider> _rangeProviders;

        public SensorHealthCheckService(IEnumerable<ISensorRangeProvider>? rangeProviders = null)
        {
            // Use provided providers or default ones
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

            // Anomaly detection rules based on device type (using strategy pattern)
            var (minValue, maxValue) = GetSensorValueRange(device.Type.ToString());
            if (minValue >= 0 && maxValue > 0)
            {
                rules.Add(AutomationRule.CreateAnomalyDetectionRule(device.Name, minValue, maxValue));
            }

            return rules;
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
