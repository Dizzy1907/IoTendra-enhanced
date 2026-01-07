using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class MigrationController : ControllerBase
    {
        private readonly IApplicationDbContext _context;

        public MigrationController(IApplicationDbContext context)
        {
            _context = context;
        }

        [HttpPost("update-role-names")]
        public async Task<IActionResult> UpdateRoleNames()
        {
            var updates = new Dictionary<string, string>
            {
                { "System Admin", "Admin" },
                { "Tenant Admin", "HomeOwner" },
                { "Manager", "Adult" },
                { "Operator", "Adult" },
                { "Viewer", "Adult" }
            };

            var updatedCount = 0;
            foreach (var (oldName, newName) in updates)
            {
                var role = _context.Roles.FirstOrDefault(r => r.Name == oldName);
                if (role != null)
                {
                    role.UpdateDetails(newName, role.Description);
                    updatedCount++;
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { message = $"Updated {updatedCount} role names", updates });
        }
    }
}
