using System;

namespace IoTendra.Application.DTOs
{
    public class DeviceDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Type { get; set; } = string.Empty; // DeviceType enum string
        public string? MqttTopic { get; set; }
        public bool IsActive { get; set; }
        public DateTime? LastSeen { get; set; }
        public string? SerialNumber { get; set; }
        public Guid? TenantId { get; set; }
        public Guid? SubAccountId { get; set; }
        public string? Room { get; set; }
        public string? SensorType { get; set; } // For sensor devices
        public long ReadingCount { get; set; }
        public object? LastReading { get; set; } // Can be structured if needed, keeping simple for now
    }

    public class DeviceDetailDto : DeviceDto
    {
        public List<ReadingDto> RecentReadings { get; set; } = new();
    }

    public class ReadingDto
    {
        public double Value { get; set; }
        public string Unit { get; set; } = string.Empty;
        public DateTime Timestamp { get; set; }
    }
}
