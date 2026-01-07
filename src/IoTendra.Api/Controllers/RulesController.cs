using Microsoft.AspNetCore.Mvc;
using IoTendra.Domain.Entities;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class RulesController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;

        public RulesController(IApplicationDbContext context, IAuditLogRepository auditLog)
        {
            _context = context;
            _auditLog = auditLog;
        }

        // POST api/rules
        [HttpPost]
        public async Task<IActionResult> CreateRule([FromBody] CreateRuleRequest request)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            var rule = new AutomationRule(
                request.Name, 
                request.TriggerDevice ?? "System", 
                request.Condition, 
                request.ActionDevice, 
                request.Action
            );
            
            rule.Update(
                request.Name, 
                request.TriggerDevice ?? "System", 
                request.Condition, 
                request.ActionDevice, 
                request.Action,
                request.ActionParameters,
                request.CooldownSeconds
            );

            _context.AutomationRules.Add(rule);
            await _context.SaveChangesAsync(System.Threading.CancellationToken.None);
            
            await _auditLog.InsertAsync(new AuditLog(
                User.Identity?.Name ?? "Unknown", 
                "RULE_CREATED", 
                null, 
                $"Created rule '{rule.Name}'"
            ));

            return Ok(new { Message = "Kural Eklendi!", RuleId = rule.Id });
        }

        // GET api/rules
        [HttpGet]
        public async Task<IActionResult> GetRules()
        {
            var rules = await _context.AutomationRules.ToListAsync();
            return Ok(rules);
        }

        // PUT api/rules/{id}
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRule(Guid id, [FromBody] UpdateRuleRequest request)
        {
            var rule = await _context.AutomationRules.FindAsync(id);

            if (rule == null)
            {
                return NotFound(new { Message = "Kural bulunamadı!" });
            }

            rule.Update(
                request.Name, 
                request.TriggerDevice ?? "System", 
                request.Condition, 
                request.ActionDevice, 
                request.Action,
                request.ActionParameters,
                request.CooldownSeconds
            );
            
            rule.Toggle(request.IsActive);

            await _context.SaveChangesAsync(System.Threading.CancellationToken.None);

            await _auditLog.InsertAsync(new AuditLog(
                User.Identity?.Name ?? "Unknown", 
                "RULE_UPDATED", 
                null, 
                $"Updated rule '{rule.Name}'"
            ));

            return Ok(new { Message = "Kural güncellendi!", RuleId = rule.Id });
        }

        // DELETE api/rules/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteRule(Guid id)
        {
            var rule = await _context.AutomationRules.FindAsync(id);
            if (rule == null) return NotFound(new { Message = "Kural bulunamadı!" });

            _context.AutomationRules.Remove(rule);
            await _context.SaveChangesAsync(System.Threading.CancellationToken.None);

            await _auditLog.InsertAsync(new AuditLog(
                User.Identity?.Name ?? "Unknown", 
                "RULE_DELETED", 
                null, 
                $"Deleted rule '{rule.Name}'"
            ));

            return Ok(new { Message = "Kural silindi!" });
        }
    }
}