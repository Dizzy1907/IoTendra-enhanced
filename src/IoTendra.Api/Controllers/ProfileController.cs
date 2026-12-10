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

    public class ChangePasswordRequest
    {
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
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
                Role = user.UserRole?.Type.ToString() ?? "User",
                ProfilePictureUrl = user.ProfilePictureUrl,
                Preferences = user.Preferences // Return the raw JSON string or object if strictly typed
            });
        }

        [HttpPut]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            try
            {
                var user = await GetCurrentUserAsync();
                if (user == null)
                {
                    return Unauthorized("User not found");
                }

                var newName = request.UserName?.Trim();
                if (newName?.Length > 100 || request.ProfilePictureUrl?.Length > 300 || request.PhoneNumber?.Length > 30)
                    return BadRequest(new { message = "Too long." });
                if (!string.IsNullOrEmpty(newName) && newName != user.UserName
                    && await _context.Users.AnyAsync(u => u.UserName == newName && u.Id != user.Id))
                    return Conflict(new { message = "This name is already taken." });

                // Use domain method to update profile
                user.UpdateProfile(
                    newName ?? user.UserName,
                    request.ProfilePictureUrl,
                    request.PhoneNumber
                );

                // Update preferences json blob
                if (request.Preferences != null)
                {
                    user.UpdateOwnPreferences(request.Preferences);
                }

                // Explicitly mark entity as modified (using DIP-compliant interface method)
                _context.MarkAsModified(user);

                await _context.SaveChangesAsync(CancellationToken.None);
                return Ok(new { message = "Profile updated successfully" });
            }
            catch (Exception ex)
            {
                // SECURITY: Never log stack traces to console
                return StatusCode(500, "Profile update failed");
            }
        }

        private static readonly IoTendra.Application.Common.Services.FailedAttempts PasswordFailures = new();

        /// <summary>Wrong current password is a 400, not a 401: the web app signs a person out on 401.</summary>
        [HttpPost("password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request,
            [FromServices] IPasswordHasher hasher, [FromServices] IPasswordValidator rules)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return Unauthorized();

            var key = user.Id.ToString();
            if (PasswordFailures.IsLocked(key, DateTime.UtcNow))
                return BadRequest(new { message = "Too many wrong passwords. Try again in 15 minutes." });
            if (user.PasswordHash == null || !hasher.Verify(request.CurrentPassword, user.PasswordHash))
            {
                PasswordFailures.Failed(key, DateTime.UtcNow);
                return BadRequest(new { message = "The current password is wrong." });
            }
            if (!rules.IsStrong(request.NewPassword))
                return BadRequest(new { message = rules.GetRequirementsMessage() });

            user.ChangePassword(hasher.Hash(request.NewPassword));
            PasswordFailures.Clear(key);
            await _context.SaveChangesAsync(CancellationToken.None);
            return Ok(new { message = "Password changed" });
        }

        [HttpPost("upload")]
        public async Task<IActionResult> UploadPhoto(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded.");
            // Served as is from our own address, so only picture types (never .html or .svg, which can run scripts).
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!new[] { ".jpg", ".jpeg", ".png", ".webp" }.Contains(extension))
                return BadRequest("Only .jpg, .png or .webp pictures.");
            if (file.Length > 2 * 1024 * 1024)
                return BadRequest("The picture is larger than 2 MB.");

            // The name can lie, so the first bytes must really be a picture.
            var head = new byte[12];
            await using (var peek = file.OpenReadStream()) { await peek.ReadAtLeastAsync(head, head.Length, false); }
            var isPicture = IoTendra.Application.Common.Services.PictureCheck.IsPicture(head);
            if (!isPicture) return BadRequest("That file is not a picture.");

            string webRootPath = _env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
            var uploadsFolder = Path.Combine(webRootPath, "uploads");
            
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            // The name is ours, never the caller's. One file per user, so uploads cannot pile up (the latest wins).
            var owner = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "unknown";
            var uniqueFileName = $"{owner}-{Guid.NewGuid():N}{extension}";
            foreach (var previous in Directory.GetFiles(uploadsFolder, owner + "-*")) System.IO.File.Delete(previous);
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
            user.UpdateOwnPreferences(json);

            await _context.SaveChangesAsync(CancellationToken.None);
            return Ok(new { message = "Preferences updated" });
        }
    }
}
