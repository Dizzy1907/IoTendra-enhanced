using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Hosting;
using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Security.Claims;
using IoTendra.Application.Common.Interfaces;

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
    // [Authorize]
    public class ProfileController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly IWebHostEnvironment _env;

        public ProfileController(IApplicationDbContext context, IWebHostEnvironment env)
        {
            _context = context;
            _env = env;
        }

        [HttpGet]
        public async Task<IActionResult> GetProfile()
        {
            // For now, assuming single user or admin for simplicity if Auth not fully hooked up
            // Or use: var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            
            // Temporary: Get ALL users mock or first user
            var user = _context.Users.FirstOrDefault();
            
            if (user == null) return NotFound("No user found");

            return Ok(new
            {
                user.UserName,
                user.Email,
                Role = user.LegacyRole.ToString(), // Map enum to string
                user.ProfilePictureUrl,
                user.PhoneNumber,
                user.Preferences
            });
        }

        [HttpPut]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            var user = _context.Users.FirstOrDefault(); // Simplified for single-user dev
            if (user == null) return NotFound();

            user.UpdateProfile(request.UserName, request.ProfilePictureUrl, request.PhoneNumber);
            if (request.Preferences != null) user.UpdatePreferences(request.Preferences);

            await _context.SaveChangesAsync(default);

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

            var uniqueFileName = Guid.NewGuid().ToString() + "_" + file.FileName;
            var filePath = Path.Combine(uploadsFolder, uniqueFileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var baseUrl = $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
            var url = $"{baseUrl}/uploads/{uniqueFileName}";
            return Ok(new { url });
        }

        [HttpGet("preferences")]
        public async Task<IActionResult> GetPreferences()
        {
            var user = _context.Users.FirstOrDefault(); // Simplified for single-user dev
            if (user == null) return NotFound();

            if (string.IsNullOrEmpty(user.Preferences))
            {
                // Default preferences
                return Ok(new
                {
                    theme = "dark",
                    tempUnit = "C",
                    notifications = true
                });
            }
            
            // Return stored JSON
            try 
            {
                var prefs = System.Text.Json.JsonSerializer.Deserialize<object>(user.Preferences);
                return Ok(prefs);
            }
            catch
            {
                // Fallback if JSON is corrupt
                 return Ok(new { theme = "dark", tempUnit = "C" });
            }
        }

        [HttpPut("preferences")]
        public async Task<IActionResult> UpdatePreferences([FromBody] object preferences)
        {
            var user = _context.Users.FirstOrDefault();
            if (user == null) return NotFound();

            var json = System.Text.Json.JsonSerializer.Serialize(preferences);
            user.UpdatePreferences(json);
            await _context.SaveChangesAsync(default);

            return Ok(new { message = "Preferences updated successfully" });
        }
    }
}
