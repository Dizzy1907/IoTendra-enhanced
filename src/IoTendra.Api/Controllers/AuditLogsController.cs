using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class AuditLogsController : ControllerBase
    {
        private readonly IAuditLogRepository _repository;

        public AuditLogsController(IAuditLogRepository repository)
        {
            _repository = repository;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<AuditLog>>> GetRecent([FromQuery] int limit = 50)
        {
            var logs = await _repository.GetRecentAsync(limit);
            return Ok(logs);
        }

        [HttpGet("user/{username}")]
        public async Task<ActionResult<IEnumerable<AuditLog>>> GetByUser(string username, [FromQuery] int limit = 50)
        {
            var logs = await _repository.GetByUsernameAsync(username, limit);
            return Ok(logs);
        }

        [HttpGet("type/{eventType}")]
        public async Task<ActionResult<IEnumerable<AuditLog>>> GetByType(string eventType, [FromQuery] int limit = 50)
        {
            var logs = await _repository.GetByEventTypeAsync(eventType, limit);
            return Ok(logs);
        }

        [HttpGet("timerange")]
        public async Task<ActionResult<IEnumerable<AuditLog>>> GetByTimeRange(
            [FromQuery] DateTime from,
            [FromQuery] DateTime to,
            [FromQuery] int limit = 500)
        {
            var logs = await _repository.GetByTimeRangeAsync(from, to, limit);
            return Ok(logs);
        }

        [HttpGet("filter")]
        public async Task<ActionResult<IEnumerable<AuditLog>>> GetFiltered(
            [FromQuery] string? eventType = null,
            [FromQuery] string? username = null,
            [FromQuery] string? actor = null,
            [FromQuery] DateTime? from = null,
            [FromQuery] DateTime? to = null,
            [FromQuery] int limit = 100)
        {
            // Start with all recent logs
            IEnumerable<AuditLog> logs;

            if (from.HasValue && to.HasValue)
            {
                logs = await _repository.GetByTimeRangeAsync(from.Value, to.Value, limit);
            }
            else if (!string.IsNullOrEmpty(eventType))
            {
                logs = await _repository.GetByEventTypeAsync(eventType, limit);
            }
            else if (!string.IsNullOrEmpty(username))
            {
                logs = await _repository.GetByUsernameAsync(username, limit);
            }
            else
            {
                logs = await _repository.GetRecentAsync(limit);
            }

            // Apply additional filters in memory
            if (!string.IsNullOrEmpty(eventType) && from.HasValue)
            {
                logs = logs.Where(l => l.EventType == eventType);
            }
            if (!string.IsNullOrEmpty(username) && (from.HasValue || !string.IsNullOrEmpty(eventType)))
            {
                logs = logs.Where(l => l.Username != null && l.Username.Contains(username, StringComparison.OrdinalIgnoreCase));
            }
            if (!string.IsNullOrEmpty(actor))
            {
                logs = logs.Where(l => l.ActorUsername != null && l.ActorUsername.Contains(actor, StringComparison.OrdinalIgnoreCase));
            }

            return Ok(logs.Take(limit));
        }

        [HttpGet("eventtypes")]
        public async Task<ActionResult<IEnumerable<string>>> GetEventTypes()
        {
            // Return distinct event types from recent logs
            var logs = await _repository.GetRecentAsync(500);
            var eventTypes = logs.Select(l => l.EventType).Distinct().OrderBy(e => e).ToList();
            return Ok(eventTypes);
        }
    }
}
