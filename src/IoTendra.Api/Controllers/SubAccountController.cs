using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.PlanLayout;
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

        public SubAccountController(IApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetSubAccounts()
        {
            // Get current user to check permissions
            var userId = User.UserId();
            var permissionService = HttpContext.RequestServices.GetRequiredService<IPermissionService>();
            
            // Get accessible room IDs for this user
            var accessibleRoomIds = await permissionService.GetAccessibleRoomIdsAsync(userId);

            var subAccounts = await _context.SubAccounts
                .Where(s => accessibleRoomIds.Contains(s.Id))
                .Select(s => new 
                {
                    s.Id,
                    s.Name,
                    s.Description,
                    s.CreatedAt,
                    s.PlanX,
                    s.PlanY,
                    s.PlanW,
                    s.PlanH,
                    s.PlanCells,
                    DeviceCount = _context.Devices.Count(d => d.SubAccountId == s.Id)
                })
                .ToListAsync();

            return Ok(subAccounts);
        }

        private async Task<string?> CheckNameAsync(string name, Guid? except)
        {
            if (name.Length is < 1 or > 60) return "Give the room a name of 1 to 60 characters.";
            var lower = name.ToLowerInvariant();
            return await _context.SubAccounts.AnyAsync(s => s.Name.ToLower() == lower && s.Id != except)
                ? "A room with this name already exists."
                : null;
        }

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> CreateSubAccount([FromBody] CreateSubAccountRequest request)
        {
            var name = request.Name?.Trim() ?? "";
            if (await CheckNameAsync(name, null) is string problem) return BadRequest(new { message = problem });

            var subAccount = new SubAccount
            {
                Id = Guid.NewGuid(),
                Name = name,
                Description = request.Description,
                CreatedAt = DateTime.UtcNow
            };

            _context.SubAccounts.Add(subAccount);
            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(subAccount);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateSubAccount(Guid id, [FromBody] UpdateSubAccountRequest request)
        {
            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id);

            if (subAccount == null) return NotFound();

            var name = request.Name?.Trim() ?? "";
            if (await CheckNameAsync(name, id) is string problem) return BadRequest(new { message = problem });
            subAccount.Name = name;
            subAccount.Description = request.Description;

            await _context.SaveChangesAsync(CancellationToken.None);
            return Ok(subAccount);
        }

        [HttpPut("layout")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> SaveLayout([FromBody] List<RoomPlacementRequest> placements)
        {
            var rooms = placements.Select(p => new RoomPlacement(p.Id, p.X, p.Y, p.W, p.H, p.Cells)).ToList();

            var ids = rooms.Select(r => r.Id).ToHashSet();
            var all = await _context.SubAccounts.ToListAsync();
            var known = all.Select(s => s.Id).ToHashSet();
            var missing = rooms.FirstOrDefault(r => !known.Contains(r.Id));
            if (missing != null) return NotFound(new { message = $"Room {missing.Id} not found." });

            // Validate the merged layout: body + already-placed rooms that are not in the body.
            var merged = rooms.Concat(all
                .Where(s => !ids.Contains(s.Id) && s.PlanX != null && s.PlanY != null && s.PlanW != null && s.PlanH != null)
                .Select(s => new RoomPlacement(s.Id, s.PlanX!.Value, s.PlanY!.Value, s.PlanW!.Value, s.PlanH!.Value, s.PlanCells)))
                .ToList();
            var error = PlanLayoutValidator.Validate(merged);
            if (error != null) return BadRequest(new { message = error });

            var subAccounts = all.Where(s => ids.Contains(s.Id)).ToList();

            foreach (var room in rooms)
            {
                var s = subAccounts.First(x => x.Id == room.Id);
                s.PlanX = room.X;
                s.PlanY = room.Y;
                s.PlanW = room.W;
                s.PlanH = room.H;
                s.PlanCells = room.Cells;
            }

            await _context.SaveChangesAsync(CancellationToken.None);
            return NoContent();
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteSubAccount(Guid id)
        {
            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id);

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

    public record RoomPlacementRequest(Guid Id, int X, int Y, int W, int H, string? Cells = null);
}