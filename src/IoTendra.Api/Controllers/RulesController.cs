using Microsoft.AspNetCore.Mvc;
using IoTendra.Domain.Entities;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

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

            // Get current user and permission service
            var userId = Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? Guid.Empty.ToString());
            var permissionService = HttpContext.RequestServices.GetRequiredService<IPermissionService>();

            // Validate trigger device access (if specified)
            if (!string.IsNullOrEmpty(request.TriggerDevice) && request.TriggerDevice != "System")
            {
                var triggerDevice = await _context.Devices.FirstOrDefaultAsync(d => d.Name == request.TriggerDevice);
                if (triggerDevice != null)
                {
                    var canAccessTrigger = await permissionService.CanAccessDeviceAsync(userId, triggerDevice.Id);
                    if (!canAccessTrigger)
                    {
                        return Forbid($"You do not have access to trigger device '{request.TriggerDevice}'");
                    }
                }
            }

            // Validate action device access
            var actionDevice = await _context.Devices.FirstOrDefaultAsync(d => d.Name == request.ActionDevice);
            if (actionDevice != null)
            {
                var canAccessAction = await permissionService.CanAccessDeviceAsync(userId, actionDevice.Id);
                if (!canAccessAction)
                {
                    return Forbid($"You do not have access to action device '{request.ActionDevice}'");
                }
            }

            var rule = new AutomationRule(
                request.Name, 
                request.TriggerDevice ?? "System", 
                request.Condition, 
                request.ActionDevice, 
                request.Action
            );
            
            if (!string.IsNullOrEmpty(request.ActionParameters) || request.CooldownSeconds > 0)
            {
                rule.Update(
                    request.Name,
                    request.TriggerDevice ?? "System",
                    request.Condition,
                    request.ActionDevice,
                    request.Action,
                    request.ActionParameters ?? "{}",
                    request.CooldownSeconds
                );
            }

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
        public async Task<IActionResult> GetRules([FromQuery] int page = 1, [FromQuery] int pageSize = 50)
        {
            var skip = (page - 1) * pageSize;
            var rules = await _context.AutomationRules
                .Skip(skip)
                .Take(pageSize)
                .ToListAsync();
            return Ok(rules);
        }

        // PUT api/rules/{id}
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRule(Guid id, [FromBody] UpdateRuleRequest request)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            
            var rule = await _context.AutomationRules.FindAsync(id);

            if (rule == null)
            {
                return NotFound(new { Message = "Kural bulunamadı!" });
            }

            try
            {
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
                    User?.Identity?.Name ?? "Unknown", 
                    "RULE_UPDATED", 
                    null, 
                    $"Updated rule '{rule.Name}'"
                ));

                return Ok(new { Message = "Kural güncellendi!", RuleId = rule.Id });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[RulesController] Error updating rule: {ex}");
                return StatusCode(500, new { Message = "Error updating rule: " + ex.Message, StackTrace = ex.StackTrace });
            }
        }

        // DELETE api/rules/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteRule(Guid id)
        {
            if (id == Guid.Empty) return BadRequest("Invalid rule ID");
            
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