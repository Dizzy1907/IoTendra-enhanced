using Microsoft.AspNetCore.Mvc;
using IoTendra.Domain.Entities;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class RulesController : ControllerBase
    {
        private readonly IApplicationDbContext _context;

        public RulesController(IApplicationDbContext context)
        {
            _context = context;
        }

        // POST api/rules
        [HttpPost]
        public async Task<IActionResult> CreateRule(string name, string targetDevice, string condition, string actionDevice = "SystemAlert", string action = "notify")
        {
            var rule = new AutomationRule(name, targetDevice, condition, actionDevice, action);
            
            _context.AutomationRules.Add(rule);
            await _context.SaveChangesAsync(System.Threading.CancellationToken.None);
            
            return Ok(new { Message = "Kural Eklendi!", RuleId = rule.Id });
        }

        // GET api/rules
        [HttpGet]
        public async Task<IActionResult> GetRules()
        {
            var rules = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.ToListAsync(_context.AutomationRules);
            return Ok(rules);
        }

        // PUT api/rules/{id}
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRule(Guid id, string name, string targetDevice, string condition, string actionDevice = "SystemAlert", string action = "notify")
        {
            var rule = await _context.AutomationRules.FindAsync(id);

            if (rule == null)
            {
                return NotFound(new { Message = "Kural bulunamadı!" });
            }

            rule.Update(name, targetDevice, condition, actionDevice, action);

            await _context.SaveChangesAsync(System.Threading.CancellationToken.None);

            return Ok(new { Message = "Kural güncellendi!", RuleId = rule.Id });
        }
    }
}