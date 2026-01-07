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
    }
}
