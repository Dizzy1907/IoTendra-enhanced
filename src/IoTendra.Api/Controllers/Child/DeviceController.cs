using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using MediatR;
using IoTendra.Application.Features.Devices.Commands.ControlDevice;
using System.Security.Claims;
using System.Linq;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace IoTendra.Api.Controllers.Child
{
    [ApiController]
    [Route("api/child/[controller]")]
    [Authorize]
    public class DeviceController : ControllerBase
    {
        private readonly IoTendra.Application.Common.Interfaces.IAuthorizationService _authorizationService;
        private readonly IMediator _mediator;

        public DeviceController(
            IoTendra.Application.Common.Interfaces.IAuthorizationService authorizationService,
            IMediator mediator)
        {
            _authorizationService = authorizationService;
            _mediator = mediator;
        }

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            return Ok(new
            {
                Title = "My Room Controls",
                UserRole = "Child",
                Message = "Welcome! You can control lights and curtains in your room.",
                SafeControls = new[]
                {
                    "Room Lights",
                    "Curtains", 
                    "Music Player",
                    "Room Temperature"
                }
            });
        }

        [HttpGet("safe-devices")]
        public async Task<IActionResult> GetSafeDevices()
        {
            var userId = GetUserId();
            
            if (!await _authorizationService.HasPermissionAsync(userId, "device:view"))
                return Forbid();

            // Mock safe devices - replace with real implementation
            return Ok(new object[]
            {
                new { Id = Guid.NewGuid(), Name = "Room Light", Type = "Light", IsOn = true, CanControl = true },
                new { Id = Guid.NewGuid(), Name = "Window Curtain", Type = "Curtain", IsOpen = false, CanControl = true },
                new { Id = Guid.NewGuid(), Name = "Music Speaker", Type = "Speaker", IsOn = false, CanControl = true }
            });
        }

        [HttpPost("{deviceId}/control")]
        public async Task<IActionResult> ControlDevice(Guid deviceId, [FromBody] ChildDeviceControlRequest request)
        {
            var userId = GetUserId();
            
            // Check child-safe control permissions
            if (!await _authorizationService.HasPermissionAsync(userId, "control:light") && 
                !await _authorizationService.HasPermissionAsync(userId, "control:curtain"))
                return Forbid();

            // Validate safe commands only
            var safeCommands = new[] { "on", "off", "open", "close" };
            if (!safeCommands.Contains(request.Command.ToLower()))
                return BadRequest("Command not allowed for child users");

            // Check if user can control this specific device
            if (!await _authorizationService.CanControlDeviceAsync(userId, deviceId))
                return Forbid("You can only control devices in your assigned room");

            var result = await _mediator.Send(new ControlDeviceCommand(deviceId, request.Command));
            if (result != IoTendra.Application.Common.Interfaces.CommandResult.Done) return StatusCode(502, new { message = "The device did not change." });

            return Ok(new { 
                success = true, 
                message = $"Device {request.Command} successfully!",
                command = request.Command 
            });
        }

        private Guid GetUserId()
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier);
            if (claim == null || string.IsNullOrEmpty(claim.Value))
                return Guid.Empty;
                
            return Guid.Parse(claim.Value);
        }
    }

    public class ChildDeviceControlRequest
    {
        public string Command { get; set; } = string.Empty;
        public object? Value { get; set; }
    }
}