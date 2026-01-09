using IoTendra.Domain.Entities;

namespace IoTendra.Application.DTOs
{
    /// <summary>
    /// Request DTO for registering a new device
    /// </summary>
    public class RegisterDeviceRequestDto
    {
        public string Name { get; set; } = string.Empty;
        public string SerialNumber { get; set; } = string.Empty;
        public DeviceType Type { get; set; }
        public string? MqttTopic { get; set; }
        public string? SensorType { get; set; }
    }

    /// <summary>
    /// Request DTO for claiming a device
    /// </summary>
    public class ClaimDeviceRequestDto
    {
        public string SerialNumber { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for assigning a device to a sub-account
    /// </summary>
    public class AssignDeviceRequestDto
    {
        public System.Guid SubAccountId { get; set; }
    }

    /// <summary>
    /// Request DTO for controlling a device
    /// </summary>
    public class DeviceControlRequestDto
    {
        public string Command { get; set; } = string.Empty;
        public object? Value { get; set; }
    }

    /// <summary>
    /// Request DTO for renaming a device
    /// </summary>
    public class RenameDeviceRequestDto
    {
        public string NewName { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for updating a device's sensor type
    /// </summary>
    public class UpdateSensorTypeRequestDto
    {
        public string? SensorType { get; set; }
    }
}
