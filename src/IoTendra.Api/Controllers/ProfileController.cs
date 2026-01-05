using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Hosting;
using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    // DTO for update
    public class UpdateProfileRequest
    {
        public string UserName { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? ProfilePictureUrl { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Preferences { get; set; } // JSON blob for extended profile data
    }

    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ProfileController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly IWebHostEnvironment _env;

        public ProfileController(IApplicationDbContext context, IWebHostEnvironment env)
        {
            _context = context;
            _env = env;
        }

        private async Task<User?> GetCurrentUserAsync()
        {
            var userIdClaim = User.FindFirst("id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
                return null;

            return await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == userId);
        }

        [HttpGet]
        public async Task<IActionResult> GetProfile()
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return Unauthorized("User not found");

            return Ok(new
            {
                UserName = user.UserName,
                Email = user.Email,
                Role = user.UserRole?.Name ?? "User",
                ProfilePictureUrl = user.ProfilePictureUrl,
                Preferences = user.Preferences // Return the raw JSON string or object if strictly typed
            });
        }

        [HttpPut]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return Unauthorized("User not found");

            // DEBUG LOGGING
            Console.WriteLine($"[ProfileUpdate] Request received for user {user.Id}. Url: {request.ProfilePictureUrl}, Name: {request.UserName}");

            // Update fields
            if (!string.IsNullOrWhiteSpace(request.UserName)) 
                user.UserName = request.UserName;
            
            // Allow updating profile pic even if empty (to remove it)
            if (request.ProfilePictureUrl != null)
            {
                user.ProfilePictureUrl = request.ProfilePictureUrl;
                Console.WriteLine($"[ProfileUpdate] Setting ProfilePictureUrl to: {request.ProfilePictureUrl}");
            }

            // Restore PhoneNumber update
            if (!string.IsNullOrWhiteSpace(request.PhoneNumber))
                user.PhoneNumber = request.PhoneNumber;

            // Update preferences json blob
            if (request.Preferences != null)
                user.Preferences = request.Preferences;

            // Note: Email updates often require verification, so we might skip or allow it carefully.
            // For now, let's allow it if provided.
            if (!string.IsNullOrWhiteSpace(request.Email))
                user.Email = request.Email;

            // Explicitly mark entity as modified using DbContext cast
            if (_context is DbContext dbContext)
            {
                dbContext.Entry(user).State = EntityState.Modified;
            }
            
            try 
            {
                await _context.SaveChangesAsync(CancellationToken.None);
                Console.WriteLine("[ProfileUpdate] SaveChangesAsync completed successfully.");
            }
            catch(Exception ex)
            {
                 Console.WriteLine($"[ProfileUpdate] ERROR saving: {ex.Message}");
                 return StatusCode(500, "Database save failed: " + ex.Message);
            }

            return Ok(new { message = "Profile updated successfully" });
        }

        [HttpPost("upload")]
        public async Task<IActionResult> UploadPhoto(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded.");

            string webRootPath = _env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
            var uploadsFolder = Path.Combine(webRootPath, "uploads");
            
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            // Sanitize filename to prevent directory traversal
            var fileName = Path.GetFileName(file.FileName);
            var uniqueFileName = Guid.NewGuid().ToString() + "_" + fileName;
            var filePath = Path.Combine(uploadsFolder, uniqueFileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            // Fix: Return absolute URL to prevent 404 errors on frontend
            var baseUrl = $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
            var url = $"{baseUrl}/uploads/{uniqueFileName}";
            return Ok(new { url });
        }

        // --- PREFERENCES ENDPOINTS (Legacy/Alternative) ---
        // Some frontend calls might use /preferences or /profile/preferences

        [HttpGet("preferences")]
        public async Task<IActionResult> GetPreferences()
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return Unauthorized();

            // Return the parsing logic or raw string? 
            // The frontend expects an object.
            // If the string is empty in DB, return default.
            if (string.IsNullOrEmpty(user.Preferences))
            {
                return Ok(new { });
            }

            // We return the raw string, but as Content mainly? 
            // Or if we know it's JSON, we can just return Ok(user.Preferences) if we want raw string 
            // BUT proper API usually returns a JSON Object.
            // Since we store it as string, we can deserialize it to object to return properly, 
            // OR just rely on client to parse string.
            // Looking at AuthService.ts: if (u.preferences) prefs = JSON.parse(u.preferences);
            // So if we return the string, client deserializes it again? No.
            // Let's rely on Newtonsoft/System.Text.Json to handle "object" return.
            // We can just return Content(user.Preferences, "application/json")
            
            return Content(user.Preferences, "application/json");
        }

        [HttpPut("preferences")]
        public async Task<IActionResult> UpdatePreferences([FromBody] object preferences)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return Unauthorized();

            // Serialize the incoming object back to string storage
            var json = System.Text.Json.JsonSerializer.Serialize(preferences);
            user.Preferences = json;

            await _context.SaveChangesAsync(CancellationToken.None);
            return Ok(new { message = "Preferences updated" });
        }
    }
}
