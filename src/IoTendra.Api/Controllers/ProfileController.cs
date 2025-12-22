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

        [HttpGet]
        public async Task<IActionResult> GetProfile()
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null) return Unauthorized();

            var user = await _context.Users.FindAsync(Guid.Parse(userId));
            if (user == null) return NotFound();

            return Ok(new
            {
                user.UserName,
                user.Email,
                user.Role,
                user.ProfilePictureUrl
            });
        }

        [HttpPut]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null) return Unauthorized();

            var user = await _context.Users.FindAsync(Guid.Parse(userId));
            if (user == null) return NotFound();

            // Logic: regular users cannot change username
            if (user.Role != Domain.Entities.UserRole.Admin && 
                !string.Equals(user.UserName, request.UserName, StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest("Only admins can change their username.");
            }

            // Update allowed fields
            user.UpdateProfile(request.UserName, request.ProfilePictureUrl);
            
            
            
            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { message = "Profile updated" });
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

            var url = $"/uploads/{uniqueFileName}";
            return Ok(new { url });
        }

        [HttpGet("preferences")]
        public async Task<IActionResult> GetPreferences()
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null) return Unauthorized();

            var user = await _context.Users.FindAsync(Guid.Parse(userId));
            if (user == null) return NotFound();

            if (string.IsNullOrEmpty(user.Preferences))
            {
                return Ok(new { }); // Default empty object
            }

            // Return as raw JSON
            return Content(user.Preferences, "application/json");
        }

        [HttpPut("preferences")]
        public async Task<IActionResult> UpdatePreferences([FromBody] object preferences)
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userId == null) return Unauthorized();

            var user = await _context.Users.FindAsync(Guid.Parse(userId));
            if (user == null) return NotFound();

            // Serialize the incoming object object to string
            var json = System.Text.Json.JsonSerializer.Serialize(preferences);
            
            user.UpdatePreferences(json);
            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { message = "Preferences updated" });
        }
    }
}
