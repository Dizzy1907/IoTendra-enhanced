using Microsoft.AspNetCore.Mvc;
using MediatR;
using IoTendra.Application.DTOs;
using IoTendra.Application.Features.Devices.Queries.GetDevices;
using IoTendra.Application.Features.Devices.Queries.GetActiveDevices;
using IoTendra.Application.Features.Devices.Queries.GetDeviceById;
using IoTendra.Application.Features.Devices.Commands.RegisterDevice;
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

        public DevicesController(
            IMediator mediator, 
            IoTendra.Application.Interfaces.ICurrentUserService currentUser)
        {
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

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<DeviceDto>> Register([FromBody] RegisterDeviceRequestDto request)
        {
            var result = await _mediator.Send(new RegisterDeviceCommand(request.Name, request.SerialNumber, request.Type, request.MqttTopic, request.SensorType));
            return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
        }

        [HttpPut("{id}/assign")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Assign(Guid id, [FromBody] AssignDeviceRequestDto request)
        {
            var success = await _mediator.Send(new AssignDeviceCommand(id, request.SubAccountId));
            if (!success) return BadRequest("Assignment failed.");
            
            return Ok(new { message = "Device assigned successfully" });
        }

        [HttpPut("{id}/unassign")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Unassign(Guid id)
        {
            var success = await _mediator.Send(new UnassignDeviceCommand(id));
            if (!success) return BadRequest("Unassignment failed.");
            
            return Ok(new { message = "Device unassigned successfully" });
        }

        [HttpPost("{id}/control")]
        public async Task<ActionResult> Control(Guid id, [FromBody] DeviceControlRequestDto request)
        {
            var success = await _mediator.Send(new ControlDeviceCommand(id, request.Command, request.Value));
            if (!success) return BadRequest("Control command failed.");
            
            return Ok(new { success = true, command = request.Command });
        }

        [HttpPut("{id}/rename")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Rename(Guid id, [FromBody] RenameDeviceRequestDto request)
        {
            var success = await _mediator.Send(new RenameDeviceCommand(id, request.NewName));
            if (!success) return BadRequest("Could not rename device.");
            
            return Ok(new { message = "Device renamed successfully" });
        }

        [HttpPut("{id}/sensor-type")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> UpdateSensorType(Guid id, [FromBody] UpdateSensorTypeRequestDto request)
        {
            var success = await _mediator.Send(new UpdateSensorTypeCommand(id, request.SensorType));
            if (!success) return BadRequest("Could not update sensor type.");
            
            return Ok(new { message = "Sensor type updated successfully" });
        }
    }
}