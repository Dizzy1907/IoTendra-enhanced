using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities; // Keep for enums and other entities
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;
using IoTendra.Api.Services;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly JwtService _jwtService;
        private readonly SecurityService _securityService;

        public AuthController(IApplicationDbContext context, JwtService jwtService, SecurityService securityService)
        {
            _context = context;
            _jwtService = jwtService;
            _securityService = securityService;
        }

        // DTO'lar
        public class RegisterRequest
        {
            public string UserName { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
        }

        public class LoginRequest
        {
            public string Username { get; set; } = string.Empty; 
            public string Password { get; set; } = string.Empty;
        }

        public class SetPasswordRequest
        {
            public string Username { get; set; } = string.Empty;
            public string NewPassword { get; set; } = string.Empty;
        }

        /*
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            // Simplified existing logic
            if (await _context.Users.AnyAsync(u => u.Email == request.Email))
                return BadRequest(new { message = "Email exists." });

            var passwordHash = HashPassword(request.Password);
            var user = new IoTendra.Domain.Entities.User(request.UserName, request.Email, UserRole.Admin); // Self-registered -> Admin for now or default
            user.SetPassword(passwordHash); // Auto activate for self-register
            
            _context.Users.Add(user);
            await _context.SaveChangesAsync(HttpContext.RequestAborted);
            
            await _securityService.LogActivityAsync(user.UserName, "REGISTER");

            return Ok(new { id = user.Id });
        }
        */

        // POST: api/auth/login
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            Console.WriteLine($"--- LOGIN ATTEMPT: {request.Username} ---");
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.UserName == request.Username);

            if (user == null)
            {
                try { await _securityService.LogActivityAsync(request.Username, "LOGIN_FAILED", null, "User not found"); } catch {}
                return Unauthorized(new { message = "Invalid credentials." });
            }

            if (!user.IsActive)
                 return Unauthorized(new { message = "Account is disabled." });

            // Admin Override
            
            // First Login Check
            if (user.Role == UserRole.User && !user.FirstLoginCompleted)
            {
                 return Ok(new { status = "FIRST_LOGIN_REQUIRED", username = user.UserName });
            }

            var passwordHash = HashPassword(request.Password);
            if (user.PasswordHash != passwordHash)
            {
                try { await _securityService.LogActivityAsync(user.UserName, "LOGIN_FAILED", null, "Wrong password"); } catch {}
                return Unauthorized(new { message = "Invalid credentials." });
            }

            // Success
            user.RecordLogin();
            await _context.SaveChangesAsync(HttpContext.RequestAborted);
            await _securityService.LogActivityAsync(user.UserName, "LOGIN_SUCCESS");

            var token = _jwtService.GenerateToken(user.Id.ToString(), user.Email, user.UserName, user.Role.ToString());

            return Ok(new
            {
                status = "SUCCESS",
                id = user.Id,
                userName = user.UserName,
                email = user.Email,
                role = user.Role.ToString(),
                profilePictureUrl = user.ProfilePictureUrl,
                token = token
            });
        }

        [HttpPost("set-password")]
        public async Task<IActionResult> SetPassword([FromBody] SetPasswordRequest request)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.UserName == request.Username);
            if (user == null) return NotFound();

            if (user.FirstLoginCompleted && user.Role != UserRole.Admin) 
                return BadRequest("Password already set.");

            var hash = HashPassword(request.NewPassword);
            user.SetPassword(hash);
            user.RecordLogin();
            
            await _context.SaveChangesAsync(HttpContext.RequestAborted);
            await _securityService.LogActivityAsync(user.UserName, "PASSWORD_SET_FIRST_TIME");
            
            var token = _jwtService.GenerateToken(user.Id.ToString(), user.Email, user.UserName, user.Role.ToString());

            return Ok(new { token, role = user.Role.ToString() });
        }

        private static string HashPassword(string password)
        {
            using var sha = SHA256.Create();
            var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(password));
            return Convert.ToBase64String(bytes);
        }
    }
}
