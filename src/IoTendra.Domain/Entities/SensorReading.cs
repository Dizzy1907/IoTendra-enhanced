// Dosya: src/IoTendra.Domain/Entities/SensorReading.cs

using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class SensorReading : BaseEntity
    {
        public Guid DeviceId { get; private set; }
        public double Value { get; private set; }
        public DateTime Timestamp { get; private set; }
        public string Unit { get; private set; }
        
        public Device Device { get; private set; } = null!;

        public SensorReading(Guid deviceId, double value, string unit)
        {
            DeviceId = deviceId;
            Value = value;
            Unit = unit;
            Timestamp = DateTime.UtcNow;
        }

        public SensorReading(Guid deviceId, double value, string unit, DateTime timestamp)
        {
            DeviceId = deviceId;
            Value = value;
            Unit = unit;
            Timestamp = timestamp;
        }
    }
}