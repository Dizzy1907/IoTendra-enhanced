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
        public string? Preferences { get; set; } // JSON blob for extended profile data
    }

    [ApiController]
    [Route("api/[controller]")]
    // [Authorize] // Temporarily disable for debugging if needed, but Bypass provides token so it should be fine
    public class ProfileController : ControllerBase
    {
        // private readonly IApplicationDbContext _context;
        private readonly IWebHostEnvironment _env;

        public ProfileController(/*IApplicationDbContext context,*/ IWebHostEnvironment env)
        {
            // _context = context;
            _env = env;
        }

        [HttpGet]
        public async Task<IActionResult> GetProfile()
        {
            // MOCK DATA
            return Ok(new
            {
                UserName = "admin",
                Email = "admin@iotendra.com",
                Role = "Admin",
                ProfilePictureUrl = "",
                Preferences = "{}" 
            });
        }

        [HttpPut]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            // MOCK SUCCESS
            return Ok(new { message = "Profile updated (MOCK)" });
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
            var preferences = new
            {
                theme = "dark",
                language = "tr",
                notifications = true,
                autoRefresh = true,
                refreshInterval = 30
            };
            
            return Ok(preferences);
        }

        [HttpPut("preferences")]
        public async Task<IActionResult> UpdatePreferences([FromBody] object preferences)
        {
            // MOCK SUCCESS
            return Ok(new { message = "Preferences updated (MOCK)" });
        }
    }
}
