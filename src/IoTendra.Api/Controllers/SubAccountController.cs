using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Api.Services;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // SECURITY: Authentication required
    public class SubAccountController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly ITenantService _tenantService;

        public SubAccountController(IApplicationDbContext context, ITenantService tenantService)
        {
            _context = context;
            _tenantService = tenantService;
        }

        [HttpGet]
        public async Task<IActionResult> GetSubAccounts()
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return Unauthorized();

            // Get current user to check permissions
            var userId = Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? Guid.Empty.ToString());
            var permissionService = HttpContext.RequestServices.GetRequiredService<IPermissionService>();
            
            // Get accessible room IDs for this user
            var accessibleRoomIds = await permissionService.GetAccessibleRoomIdsAsync(userId);

            var subAccounts = await _context.SubAccounts
                .Where(s => s.TenantId == tenantId.Value && accessibleRoomIds.Contains(s.Id))
                .Select(s => new 
                {
                    s.Id,
                    s.Name,
                    s.Description,
                    s.CreatedAt,
                    DeviceCount = _context.Devices.Count(d => d.SubAccountId == s.Id)
                })
                .ToListAsync();

            return Ok(subAccounts);
        }

        [HttpPost]
        public async Task<IActionResult> CreateSubAccount([FromBody] CreateSubAccountRequest request)
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return Unauthorized();

            var subAccount = new SubAccount
            {
                Id = Guid.NewGuid(),
                Name = request.Name,
                Description = request.Description,
                TenantId = tenantId.Value,
                CreatedAt = DateTime.UtcNow
            };

            _context.SubAccounts.Add(subAccount);
            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(subAccount);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateSubAccount(Guid id, [FromBody] UpdateSubAccountRequest request)
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return Unauthorized();

            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id && s.TenantId == tenantId.Value);

            if (subAccount == null) return NotFound();

            subAccount.Name = request.Name;
            subAccount.Description = request.Description;

            await _context.SaveChangesAsync(CancellationToken.None);
            return Ok(subAccount);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteSubAccount(Guid id)
        {
            var tenantId = _tenantService.TenantId;
            if (tenantId == null) return Unauthorized();

            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id && s.TenantId == tenantId.Value);

            if (subAccount == null) return NotFound();

            _context.SubAccounts.Remove(subAccount);
            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { message = "SubAccount deleted successfully" });
        }
    }
    
    public class CreateSubAccountRequest
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
    }

    public class UpdateSubAccountRequest
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
    }
}