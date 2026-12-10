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

        [HttpGet("filter")]
        public async Task<ActionResult<IEnumerable<AuditLog>>> GetFiltered(
            [FromQuery] string? eventType = null,
            [FromQuery] string? username = null,
            [FromQuery] DateTime? from = null,
            [FromQuery] DateTime? to = null,
            [FromQuery] int limit = 100) =>
            Ok(await _repository.FindAsync(eventType, username, from, to, limit));

        [HttpGet("eventtypes")]
        public async Task<ActionResult<IEnumerable<string>>> GetEventTypes()
        {
            // Return distinct event types from recent logs
            var logs = await _repository.FindAsync(limit: 500);
            var eventTypes = logs.Select(l => l.EventType).Distinct().OrderBy(e => e).ToList();
            return Ok(eventTypes);
        }
    }
}
