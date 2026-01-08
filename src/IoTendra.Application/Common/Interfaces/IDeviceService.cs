using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    public interface IDeviceService
    {
        // System Admin
        Task<Device> RegisterNewDeviceAsync(string name, string serialNumber, DeviceType type, string? mqttTopic = null, string? sensorType = null);
        Task<List<Device>> GetUnclaimedDevicesAsync();

        // Tenant Admin
        Task<bool> ClaimDeviceAsync(string serialNumber);
        
        Task<List<Device>> GetTenantDevicesAsync();
        
        Task<bool> AssignDeviceToSubAccountAsync(Guid deviceId, Guid subAccountId);

        Task<bool> UnassignDeviceAsync(Guid deviceId);

        Task<bool> RenameDeviceAsync(Guid deviceId, string newName);

        Task<bool> UpdateSensorTypeAsync(Guid deviceId, string? sensorType);
        
        Task<bool> ControlDeviceAsync(Guid deviceId, string command, object? value = null);
    }
}
