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
    public class SmartScenesController : ControllerBase
    {
        private readonly IMediator _mediator;

        public SmartScenesController(IMediator mediator)
        {
            _mediator = mediator;
        }

        [HttpGet]
        public async Task<ActionResult<List<SmartSceneDto>>> GetAll()
        {
            var userIdClaim = User.FindFirst("userId") ?? User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier);
            var userId = userIdClaim != null ? Guid.Parse(userIdClaim.Value) : Guid.Empty;
            
            var result = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Queries.GetScenes.GetScenesQuery(userId));
            return Ok(result);
        }

        [HttpGet("{id}/debug")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> GetDebug(Guid id)
        {
            var context = HttpContext.RequestServices.GetRequiredService<IoTendra.Application.Common.Interfaces.IApplicationDbContext>();
            var scene = await context.SmartScenes.FindAsync(id);
            if (scene == null) return NotFound();
            return Ok(new { 
                scene.Id, 
                scene.Name, 
                scene.CronExpression, 
                scene.IsEnabled, 
                scene.LastRunAt,
                ConfigJson = scene.ConfigJson,
                CurrentTime = DateTime.UtcNow
            });
        }

        [HttpGet("rooms")]
        public async Task<ActionResult<List<string>>> GetRooms()
        {
            var result = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Queries.GetRooms.GetRoomsQuery());
            return Ok(result);
        }

        [HttpGet("templates")]
        public async Task<ActionResult<List<object>>> GetTemplates()
        {
            var result = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Queries.GetTemplates.GetTemplatesQuery());
            return Ok(result);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,Adult")]
        public async Task<ActionResult<List<Guid>>> Create([FromBody] CreateSmartSceneCommandDto request)
        {
            // Only an admin decides who can see a scene.
            if (!User.IsInRole("Admin")) request.AllowedRoleIds = null;
            var result = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Commands.CreateScene.CreateSceneCommand(request));
            return Ok(result);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin,Adult")]
        public async Task<ActionResult> Update(Guid id, [FromBody] UpdateSmartSceneCommandDto request)
        {
            if (!User.IsInRole("Admin")) request.AllowedRoleIds = null;
            var success = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Commands.UpdateScene.UpdateSceneCommand(id, request));
            if (!success) return NotFound();
            return NoContent();
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin,Adult")]
        public async Task<ActionResult> Delete(Guid id)
        {
            var success = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Commands.DeleteScene.DeleteSceneCommand(id));
            if (!success) return NotFound();
            return NoContent();
        }

        [HttpPatch("{id}/toggle")]
        public async Task<ActionResult> Toggle(Guid id, [FromBody] ToggleSmartSceneRequestDto request)
        {
            var success = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Commands.ToggleScene.ToggleSceneCommand(id, request.IsEnabled,
                Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value)));
            if (!success) return NotFound();
            return Ok(new { id, isEnabled = request.IsEnabled });
        }

        [HttpPatch("{id}/role-access")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> UpdateRoleAccess(Guid id, [FromBody] UpdateSceneRoleAccessRequestDto request)
        {
            var success = await _mediator.Send(new IoTendra.Application.Features.SmartScenes.Commands.UpdateSceneRoleAccess.UpdateSceneRoleAccessCommand(id, request.AllowedRoleIds));
            if (!success) return NotFound();
            return Ok(new { id, allowedRoleIds = request.AllowedRoleIds });
        }
    }
}
