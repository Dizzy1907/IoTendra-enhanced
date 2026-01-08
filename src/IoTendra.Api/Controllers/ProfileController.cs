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
            try
            {
                Console.WriteLine($"[ProfileUpdate] === START === Request: UserName={request.UserName}, Phone={request.PhoneNumber}, PicUrl={request.ProfilePictureUrl}");
                
                var user = await GetCurrentUserAsync();
                if (user == null)
                {
                    Console.WriteLine("[ProfileUpdate] User not found in token");
                    return Unauthorized("User not found");
                }

                Console.WriteLine($"[ProfileUpdate] User found: {user.Id}, Current UserName: {user.UserName}");

                // Use domain method to update profile
                user.UpdateProfile(
                    request.UserName ?? user.UserName,
                    request.ProfilePictureUrl,
                    request.PhoneNumber
                );
                
                Console.WriteLine($"[ProfileUpdate] UpdateProfile method called successfully");

                // Update preferences json blob
                if (request.Preferences != null)
                {
                    user.UpdatePreferences(request.Preferences);
                    Console.WriteLine($"[ProfileUpdate] Preferences updated: {request.Preferences?.Substring(0, Math.Min(100, request.Preferences.Length))}...");
                }

                // Explicitly mark entity as modified using DbContext cast
                if (_context is DbContext dbContext)
                {
                    dbContext.Entry(user).State = EntityState.Modified;
                    Console.WriteLine($"[ProfileUpdate] Entity state set to Modified");
                }
                else
                {
                    Console.WriteLine("[ProfileUpdate] WARNING: _context is not DbContext, cannot set entity state");
                }
                
                try 
                {
                    var entriesSaved = await _context.SaveChangesAsync(CancellationToken.None);
                    Console.WriteLine($"[ProfileUpdate] SaveChangesAsync completed. Entries saved: {entriesSaved}");
                    
                    if (entriesSaved == 0) {
                         Console.WriteLine("[ProfileUpdate] WARNING: 0 entries saved. Checking entity state...");
                         if (_context is DbContext db) {
                             Console.WriteLine($"[ProfileUpdate] Entity State: {db.Entry(user).State}");
                         }
                    }
                }
                catch(Exception ex)
                {
                     Console.WriteLine($"[ProfileUpdate] ERROR saving: {ex.Message}");
                     Console.WriteLine($"[ProfileUpdate] Stack trace: {ex.StackTrace}");
                     if (ex.InnerException != null)
                     {
                         Console.WriteLine($"[ProfileUpdate] Inner exception: {ex.InnerException.Message}");
                         Console.WriteLine($"[ProfileUpdate] Inner stack trace: {ex.InnerException.StackTrace}");
                     }
                     return StatusCode(500, "Database save failed: " + ex.Message);
                }

                Console.WriteLine("[ProfileUpdate] === SUCCESS ===");
                return Ok(new { message = "Profile updated successfully" });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ProfileUpdate] FATAL ERROR: {ex.Message}");
                Console.WriteLine($"[ProfileUpdate] Type: {ex.GetType().Name}");
                Console.WriteLine($"[ProfileUpdate] Stack trace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[ProfileUpdate] Inner exception: {ex.InnerException.Message}");
                    Console.WriteLine($"[ProfileUpdate] Inner stack trace: {ex.InnerException.StackTrace}");
                }
                return StatusCode(500, $"Profile update failed: {ex.Message}");
            }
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
