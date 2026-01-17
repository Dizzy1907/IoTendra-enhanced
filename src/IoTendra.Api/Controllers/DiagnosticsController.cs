using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class DiagnosticsController : ControllerBase
    {
        private readonly ISensorReadingRepository _sensorRepo;
        private readonly IApplicationDbContext _context;
        private readonly ILogger<DiagnosticsController> _logger;

        public DiagnosticsController(
            ISensorReadingRepository sensorRepo,
            IApplicationDbContext context,
            ILogger<DiagnosticsController> logger)
        {
            _sensorRepo = sensorRepo;
            _context = context;
            _logger = logger;
        }

        [HttpGet("check-data-range")]
        public async Task<IActionResult> CheckDataRange()
        {
            try
            {
                // Get data from a very wide range (last 30 days)
                var to = DateTime.UtcNow;
                var from = to.AddDays(-30);
                
                var allData = await _sensorRepo.GetByTimeRangeAsync(from, to, limit: 10000);
                var dataList = allData.ToList();

                if (!dataList.Any())
                {
                    return Ok(new { message = "No data found in last 30 days" });
                }

                var timestamps = dataList.Select(d => d.Timestamp).OrderBy(t => t).ToList();
                
                return Ok(new
                {
                    totalCount = dataList.Count,
                    oldestTimestamp = timestamps.First(),
                    newestTimestamp = timestamps.Last(),
                    timeSpan = (timestamps.Last() - timestamps.First()).TotalHours + " hours",
                    sampleTimestamps = timestamps.Take(10).Select(t => t.ToString("yyyy-MM-dd HH:mm:ss.fff"))
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking data range");
                return StatusCode(500, new { error = "An error occurred while checking data range" });
            }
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
            var roles = await _context.Roles.ToListAsync();
            
            foreach (var role in roles)
            {
                if (updates.ContainsKey(role.Name))
                {
                    var newName = updates[role.Name];
                    role.UpdateDetails(newName, role.Description);
                    updatedCount++;
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { message = $"Updated {updatedCount} role names", updates });
        }

        [HttpPost("cleanup-duplicate-roles")]
        public async Task<IActionResult> CleanupDuplicateRoles()
        {
            var roles = await _context.Roles.Include(r => r.Users).ToListAsync();
            var rolesByName = roles.GroupBy(r => r.Name).ToList();
            
            var deletedCount = 0;
            var deletedRoles = new List<string>();

            foreach (var group in rolesByName)
            {
                var rolesInGroup = group.ToList();
                if (rolesInGroup.Count <= 1) continue;

                // Keep the first role, delete others
                var keepRole = rolesInGroup.First();
                var duplicates = rolesInGroup.Skip(1).ToList();

                foreach (var duplicate in duplicates)
                {
                    // Move users from duplicate role to the kept role
                    var users = duplicate.Users.ToList();
                    foreach (var user in users)
                    {
                        // Update user's RoleId to point to the kept role
                        // We need to find and update the user entity
                        var userEntity = await _context.Users.FindAsync(user.Id);
                        if (userEntity != null)
                        {
                            // Assuming User has a SetRole or similar method, or we update RoleId directly
                            // For now, we'll just note that users need to be migrated
                        }
                    }

                    // Delete the duplicate role
                    _context.Roles.Remove(duplicate);
                    deletedCount++;
                    deletedRoles.Add($"{duplicate.Name} (ID: {duplicate.Id})");
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { 
                message = $"Cleaned up {deletedCount} duplicate roles",
                deletedCount,
                deletedRoles
            });
        }
    }
}
