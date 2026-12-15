using Microsoft.AspNetCore.Mvc;
using MediatR;
using IoTendra.Application.DTOs;
using IoTendra.Application.Features.Rules.Queries.GetRules;
using IoTendra.Application.Features.Rules.Commands.CreateRule;
using IoTendra.Application.Features.Rules.Commands.UpdateRule;
using IoTendra.Application.Features.Rules.Commands.DeleteRule;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class RulesController : ControllerBase
    {
        private readonly IMediator _mediator;

        public RulesController(IMediator mediator)
        {
            _mediator = mediator;
        }

        /// <summary>
        /// Get all automation rules (paginated)
        /// </summary>
        [HttpGet]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<IEnumerable<AutomationRuleDto>>> GetAll()
        {
            var result = await _mediator.Send(new GetRulesQuery());
            return Ok(result);
        }

        /// <summary>
        /// Create a new automation rule
        /// </summary>
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<Guid>> Create([FromBody] CreateRuleCommandDto request)
        {
            try
            {
                var id = await _mediator.Send(new CreateRuleCommand(request));
                return Ok(new { message = "Rule added.", RuleId = id });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Forbid(ex.Message);
            }
            catch (IoTendra.Application.Common.Exceptions.ValidationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        /// <summary>
        /// Update an existing automation rule
        /// </summary>
        [HttpPut("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Update(Guid id, [FromBody] UpdateRuleCommandDto request)
        {
            bool success;
            try { success = await _mediator.Send(new UpdateRuleCommand(id, request)); }
            catch (IoTendra.Application.Common.Exceptions.ValidationException ex) { return BadRequest(new { message = ex.Message }); }

            if (!success) return NotFound(new { message = "Rule not found." });

            return Ok(new { message = "Rule updated.", RuleId = id });
        }

        /// <summary>
        /// Delete an automation rule
        /// </summary>
        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Delete(Guid id)
        {
            var success = await _mediator.Send(new DeleteRuleCommand(id));

            if (!success) return NotFound(new { message = "Rule not found." });

            return Ok(new { message = "Rule deleted." });
        }
    }
}