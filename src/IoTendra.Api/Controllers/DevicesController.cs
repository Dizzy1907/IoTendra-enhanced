using Microsoft.AspNetCore.Mvc;
using MediatR;
using IoTendra.Application.DTOs;
using IoTendra.Application.Features.Devices.Queries.GetDevices;
using IoTendra.Application.Features.Devices.Queries.GetActiveDevices;
using IoTendra.Application.Features.Devices.Queries.GetDeviceById;
using IoTendra.Application.Features.Devices.Commands.RegisterDevice;
using IoTendra.Application.Features.Devices.Commands.RemoveDevice;
using IoTendra.Application.Features.Devices.Commands.AssignDevice;
using IoTendra.Application.Features.Devices.Commands.UnassignDevice;
using IoTendra.Application.Features.Devices.Commands.ControlDevice;
using IoTendra.Application.Features.Devices.Commands.RenameDevice;
using IoTendra.Application.Features.Devices.Commands.UpdateSensorType;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class DevicesController : ControllerBase
    {
        private readonly IMediator _mediator;
        private readonly IoTendra.Application.Interfaces.ICurrentUserService _currentUser;

        private readonly IoTendra.Application.Common.Interfaces.IPermissionService _permissions;

        public DevicesController(
            IMediator mediator,
            IoTendra.Application.Interfaces.ICurrentUserService currentUser,
            IoTendra.Application.Common.Interfaces.IPermissionService permissions)
        {
            _permissions = permissions;
            _mediator = mediator;
            _currentUser = currentUser;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<DeviceDto>>> GetAll()
        {
            var result = await _mediator.Send(new GetDevicesQuery(_currentUser.UserId));
            return Ok(result);
        }

        [HttpGet("active")]
        public async Task<ActionResult<IEnumerable<DeviceDto>>> GetActive()
        {
            var result = await _mediator.Send(new GetActiveDevicesQuery(_currentUser.UserId));
            return Ok(result);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<DeviceDetailDto>> GetById(Guid id)
        {
            var result = await _mediator.Send(new GetDeviceByIdQuery(id, _currentUser.UserId));
            if (result == null) return NotFound();
            return Ok(result);
        }

        /// <summary>Names boards have sent that no sensor was added for, for the Add device screen.</summary>
        [HttpGet("heard")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<IEnumerable<string>>> Heard([FromServices] IApplicationDbContext db) =>
            Ok(await IoTendra.Application.Features.Readings.UnknownDevices.NotAddedAsync(db, DateTime.UtcNow, HttpContext.RequestAborted));

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<DeviceDto>> Register([FromBody] RegisterDeviceRequestDto request)
        {
            IoTendra.Application.DTOs.DeviceDto result;
            try
            {
                result = await _mediator.Send(new RegisterDeviceCommand(request.Name, request.Type, request.Kind, request.RoomId));
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
            return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
        }

        [HttpGet("{id}/usage")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<DeviceUsage>> Usage(Guid id)
        {
            var usage = await _mediator.Send(new GetDeviceUsageQuery(id));
            return usage == null ? NotFound() : Ok(usage);
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Remove(Guid id) =>
            await _mediator.Send(new RemoveDeviceCommand(id)) ? NoContent() : NotFound();

        [HttpPut("{id}/assign")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Assign(Guid id, [FromBody] AssignDeviceRequestDto request)
        {
            var success = await _mediator.Send(new AssignDeviceCommand(id, request.SubAccountId));
            if (!success) return BadRequest(new { message = "Assignment failed." });
            
            return Ok(new { message = "Device assigned successfully" });
        }

        [HttpPut("{id}/unassign")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Unassign(Guid id)
        {
            var success = await _mediator.Send(new UnassignDeviceCommand(id));
            if (!success) return BadRequest(new { message = "Unassignment failed." });
            
            return Ok(new { message = "Device unassigned successfully" });
        }

        [HttpPost("{id}/control")]
        public async Task<ActionResult> Control(Guid id, [FromBody] DeviceControlRequestDto request)
        {
            if (ControlDeviceCommand.Wanted(request.Command) == null) return BadRequest(new { message = "Command must be on or off." });
            if (!await _permissions.CanAccessDeviceAsync(_currentUser.UserId, id))
                return StatusCode(403, new { message = "This device is not in your rooms." });
            return ToResponse(await _mediator.Send(new ControlDeviceCommand(id, request.Command)), request.Command);
        }

        private ActionResult ToResponse(IoTendra.Application.Common.Interfaces.CommandResult result, string command) => result switch
        {
            IoTendra.Application.Common.Interfaces.CommandResult.Done => Ok(new { success = true, command }),
            IoTendra.Application.Common.Interfaces.CommandResult.NotFound => NotFound(new { message = "Device not found." }),
            IoTendra.Application.Common.Interfaces.CommandResult.NotSent => StatusCode(503, new { message = "Couldn't reach home." }),
            IoTendra.Application.Common.Interfaces.CommandResult.NoReply => StatusCode(504, new { message = "The device did not answer." }),
            _ => Conflict(new { message = "The device did not change." })
        };

        [HttpPut("{id}/rename")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Rename(Guid id, [FromBody] RenameDeviceRequestDto request)
        {
            var success = await _mediator.Send(new RenameDeviceCommand(id, request.NewName));
            if (!success) return BadRequest(new { message = "Could not rename device. Each device needs its own name." });
            
            return Ok(new { message = "Device renamed successfully" });
        }

        [HttpPut("{id}/sensor-type")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> UpdateSensorType(Guid id, [FromBody] UpdateSensorTypeRequestDto request)
        {
            var success = await _mediator.Send(new UpdateSensorTypeCommand(id, request.SensorType));
            if (!success) return BadRequest(new { message = "Could not update sensor type." });
            
            return Ok(new { message = "Sensor type updated successfully" });
        }
    }
}