using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using MediatR;
using IoTendra.Application.DTOs;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class SecurityController : ControllerBase
    {
        private readonly IMediator _mediator;

        public SecurityController(IMediator mediator)
        {
            _mediator = mediator;
        }

        [HttpPost("user")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request)
        {
            var roleId = request.GetRoleIdAsGuid();
            if (!roleId.HasValue)
            {
                return BadRequest(new { message = "Invalid or missing Role ID" });
            }

            var command = new IoTendra.Application.Features.Users.Commands.CreateUser.CreateUserCommand(
                request.UserName,
                request.Email,
                roleId,
                request.Preferences
            );

            var result = await _mediator.Send(command);

            if (!result.Success)
            {
                return BadRequest(new { message = result.Message });
            }

            return Ok(new { message = result.Message, userId = result.UserId });
        }

        [HttpGet("users")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetUsers()
        {
            var query = new IoTendra.Application.Features.Users.Queries.GetUsers.GetUsersQuery();
            var result = await _mediator.Send(query);
            return Ok(result);
        }

        private Guid CurrentUserId => Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);

        [HttpDelete("user/{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteUser(Guid id)
        {
            var command = new IoTendra.Application.Features.Users.Commands.DeleteUser.DeleteUserCommand(id, CurrentUserId);
            var result = await _mediator.Send(command);

            if (!result.Success)
            {
                return BadRequest(new { message = result.Message });
            }

            return Ok(new { message = result.Message });
        }

        [HttpPut("user/{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateUser(Guid id, [FromBody] UpdateUserRequest request)
        {
            var command = new IoTendra.Application.Features.Users.Commands.UpdateUser.UpdateUserCommand(
                id,
                request.RoleId,
                request.AllowedRoomIds,
                CurrentUserId
            );
            
            var result = await _mediator.Send(command);
            
            if (!result.Success)
            {
                return BadRequest(new { message = result.Message });
            }
            
            return Ok(new { message = result.Message });
        }

        [HttpGet("user/{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetUser(Guid id)
        {
            var query = new IoTendra.Application.Features.Users.Queries.GetUserById.GetUserByIdQuery(id);
            var result = await _mediator.Send(query);
            
            if (result == null)
            {
                return NotFound(new { message = "User not found" });
            }
            
            return Ok(result);
        }
    }
}