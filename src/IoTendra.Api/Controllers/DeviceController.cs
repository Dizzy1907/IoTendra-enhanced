using System.Security.Claims;
using IoTendra.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // SECURITY: Authentication required
    public class DeviceController : ControllerBase
    {
        private readonly IDeviceService _deviceService;

        public DeviceController(IDeviceService deviceService)
        {
            _deviceService = deviceService;
        }

        // System Admin: Register new device into inventory
        [HttpPost]
        // [Authorize(Roles = "Admin")]
        public async Task<IActionResult> RegisterDevice([FromBody] RegisterDeviceRequest request)
        {
            var device = await _deviceService.RegisterNewDeviceAsync(request.Name, request.SerialNumber, request.Type, request.MqttTopic);
            return Ok(new DeviceDto 
            { 
                Id = device.Id, 
                Name = device.Name, 
                SerialNumber = device.SerialNumber, 
                Type = device.Type,
                SensorType = device.SensorType,
                IsActive = device.IsActive,
                MqttTopic = device.MqttTopic
            });
        }

        // System Admin: Check inventory (unclaimed devices)
        [HttpGet("inventory")]
        // [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetInventory()
        {
            var devices = await _deviceService.GetUnclaimedDevicesAsync();
            return Ok(devices.Select(d => new DeviceDto
            {
                Id = d.Id,
                Name = d.Name,
                SerialNumber = d.SerialNumber,
                Type = d.Type,
                SensorType = d.SensorType,
                IsActive = d.IsActive,
                MqttTopic = d.MqttTopic
            }));
        }

        // Tenant Admin: List their devices
        [HttpGet]
        public async Task<IActionResult> GetMyDevices()
        {
            var devices = await _deviceService.GetTenantDevicesAsync();
            return Ok(devices.Select(d => new DeviceDto
            {
                Id = d.Id,
                Name = d.Name,
                SerialNumber = d.SerialNumber,
                Type = d.Type,
                SensorType = d.SensorType,
                IsActive = d.IsActive,
                MqttTopic = d.MqttTopic,
                SubAccountId = d.SubAccountId,
                SubAccountName = d.SubAccount?.Name
            }));
        }

        // Tenant Admin: Claim a device by Serial Number
        [HttpPost("claim")]
        public async Task<IActionResult> ClaimDevice([FromBody] ClaimDeviceRequest request)
        {
            var success = await _deviceService.ClaimDeviceAsync(request.SerialNumber);
            if (!success) return BadRequest("Could not claim device. Invalid serial number or already claimed.");
            return Ok(new { message = "Device claimed successfully" });
        }

        // Tenant Admin: Assign device to Sub-Account (Room/Team)
        [HttpPut("{id}/assign")]
        public async Task<IActionResult> AssignToSubAccount(Guid id, [FromBody] AssignDeviceRequest request)
        {
            var success = await _deviceService.AssignDeviceToSubAccountAsync(id, request.SubAccountId);
            if (!success) return BadRequest("Assignment failed. Check device and sub-account validity.");
            return Ok(new { message = "Device assigned successfully" });
        }

        // Tenant Admin: Control Device (e.g. Toggle Light)
        [HttpPost("{id}/control")]
        public async Task<IActionResult> Control(Guid id, [FromBody] DeviceControlRequest request)
        {
            var result = await _deviceService.ControlDeviceAsync(id, request.Command, request.Value);
            if (!result) return BadRequest("Control command failed.");
            return Ok(new { success = true, command = request.Command });
        }

        // Tenant Admin: Unassign from Sub-Account
        [HttpPut("{id}/unassign")]
        public async Task<IActionResult> Unassign(Guid id)
        {
            var success = await _deviceService.UnassignDeviceAsync(id);
            if (!success) return BadRequest("Unassignment failed.");
            return Ok(new { message = "Device unassigned successfully" });
        }

        // Tenant Admin: Rename device (friendly name)
        [HttpPut("{id}/rename")]
        public async Task<IActionResult> RenameDevice(Guid id, [FromBody] RenameDeviceRequest request)
        {
            var success = await _deviceService.RenameDeviceAsync(id, request.NewName);
            if (!success) return BadRequest("Could not rename device.");
            return Ok(new { message = "Device renamed successfully", newName = request.NewName });
        }

        // Tenant Admin: Update Sensor Type
        [HttpPut("{id}/sensor-type")]
        public async Task<IActionResult> UpdateSensorType(Guid id, [FromBody] UpdateSensorTypeRequest request)
        {
            var success = await _deviceService.UpdateSensorTypeAsync(id, request.SensorType);
            if (!success) return BadRequest("Could not update sensor type.");
            return Ok(new { message = "Sensor type updated successfully", sensorType = request.SensorType });
        }
    }

    // DTOs
    public class RegisterDeviceRequest
    {
        public string Name { get; set; } = string.Empty;
        public string SerialNumber { get; set; } = string.Empty;
        public DeviceType Type { get; set; }
        public string? MqttTopic { get; set; }
        public string? SensorType { get; set; }
    }

    public class ClaimDeviceRequest
    {
        public string SerialNumber { get; set; } = string.Empty;
    }

    public class AssignDeviceRequest
    {
        public Guid SubAccountId { get; set; }
    }

    public class DeviceControlRequest
    {
        public string Command { get; set; } = string.Empty;
        public object? Value { get; set; }
    }

    public class RenameDeviceRequest
    {
        public string NewName { get; set; } = string.Empty;
    }

    public class UpdateSensorTypeRequest
    {
        public string? SensorType { get; set; }
    }

    public class DeviceDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string SerialNumber { get; set; } = string.Empty;
        public DeviceType Type { get; set; }
        public string? SensorType { get; set; }
        public bool IsActive { get; set; }
        public string MqttTopic { get; set; } = string.Empty;
        public Guid? SubAccountId { get; set; }
        public string? SubAccountName { get; set; }
    }
}
