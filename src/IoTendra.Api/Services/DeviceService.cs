using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Services
{
    public class DeviceService : IDeviceService
    {
        private readonly IApplicationDbContext _context;
        private readonly ITenantService _tenantService;

        public DeviceService(IApplicationDbContext context, ITenantService tenantService)
        {
            _context = context;
            _tenantService = tenantService;
        }

        public async Task<Device> RegisterNewDeviceAsync(string name, string serialNumber, DeviceType type, string? mqttTopic = null, string? sensorType = null)
        {
            var topic = mqttTopic ?? $"iotendra/devices/{serialNumber}";
            var device = new Device(name, serialNumber, topic, type, sensorType: sensorType);
            
            _context.Devices.Add(device);
            await _context.SaveChangesAsync(CancellationToken.None);
            
            return device;
        }

        public async Task<List<Device>> GetUnclaimedDevicesAsync()
        {
             return await _context.Devices
                .Where(d => d.TenantId == null)
                .ToListAsync();
        }

        public async Task<bool> ClaimDeviceAsync(string serialNumber)
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return false; // Must be authenticated as a tenant user

            var device = await _context.Devices.FirstOrDefaultAsync(d => d.SerialNumber == serialNumber);
            if (device == null) return false; // Not found
            
            if (device.TenantId != null) return false; // Already claimed

            device.Claim(tenantId.Value);
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<List<Device>> GetTenantDevicesAsync()
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return new List<Device>();

            return await _context.Devices
                .Where(d => d.TenantId == tenantId.Value)
                .Include(d => d.SubAccount) // Include sub-account info
                .ToListAsync();
        }

        public async Task<bool> AssignDeviceToSubAccountAsync(Guid deviceId, Guid subAccountId)
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return false;

            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId && d.TenantId == tenantId.Value);
            if (device == null) return false;

            // Verify SubAccount belongs to Tenant
            var subAccount = await _context.SubAccounts.FirstOrDefaultAsync(s => s.Id == subAccountId && s.TenantId == tenantId.Value);
            if (subAccount == null) return false;

            device.AssignToSubAccount(subAccountId);
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> UnassignDeviceAsync(Guid deviceId)
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return false;

            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId && d.TenantId == tenantId.Value);
            if (device == null) return false;

            device.Unassign();
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> ControlDeviceAsync(Guid deviceId, string command, object? value = null)
        {
             var tenantId = _tenantService.TenantId;
            if (tenantId == null) return false;

            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId && d.TenantId == tenantId.Value);
            if (device == null) return false;

            if (command == "toggle")
            {
                if (device.IsActive) device.Deactivate();
                else device.UpdateLastSeen();
            }
            
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> RenameDeviceAsync(Guid deviceId, string newName)
        {
            var tenantId = _tenantService.TenantId;
            
            // Find device - allow unclaimed devices (TenantId == null) or devices owned by current tenant
            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId);
            if (device == null) return false;

            // If device is claimed, verify tenant ownership
            if (device.TenantId != null && device.TenantId != tenantId)
                return false;

            var oldName = device.Name;
            device.Rename(newName);

            // Update related automation rules to preserve logic (only for claimed devices)
            if (device.TenantId != null)
            {
                var relatedRules = await _context.AutomationRules
                    .Where(r => r.TriggerDevice == oldName || r.ActionDevice == oldName 
                        || r.ActionParameters! != null && r.ActionParameters.Contains(oldName))
                    .ToListAsync();

                foreach (var rule in relatedRules)
                {
                    rule.UpdateDeviceReference(oldName, newName);
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> UpdateSensorTypeAsync(Guid deviceId, string? sensorType)
        {
            var tenantId = _tenantService.TenantId;
            
            // Find device - allow unclaimed devices (TenantId == null) or devices owned by current tenant
            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId);
            if (device == null) return false;

            // If device is claimed, verify tenant ownership
            if (device.TenantId != null && device.TenantId != tenantId)
                return false;

            device.UpdateSensorType(sensorType);
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }
    }
}
