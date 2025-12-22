using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Api.Services;
using IoTendra.Domain.Entities;
using System.Security.Claims;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")] // Sadece Admin
    public class SecurityController : ControllerBase
    {
        private readonly SecurityService _securityService;

        public SecurityController(SecurityService securityService)
        {
            _securityService = securityService;
        }

        [HttpGet("logs")]
        public async Task<IActionResult> GetAuditLogs()
        {
            var logs = await _securityService.GetAuditLogsAsync(500); // Son 500 log
            return Ok(logs);
        }

        [HttpGet("users")]
        public async Task<IActionResult> GetUsers()
        {
            var users = await _securityService.GetUsersAsync();
            return Ok(users.Select(u => new 
            {
                u.Id,
                u.UserName,
                u.Email,
                u.Role,
                u.IsActive,
                u.FirstLoginCompleted,
                u.LastLoginAt
            }));
        }

        [HttpPost("user")]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request)
        {
            var admin = HttpContext.User.Identity?.Name;
            await _securityService.CreateUserAsync(request.UserName, request.Email, request.Role, admin!);
            return Ok(new { message = "User created successfully" });
        }

        [HttpPost("user/{id}/role")]
        public async Task<IActionResult> UpdateRole(Guid id, [FromBody] UpdateRoleRequest request)
        {
             var admin = HttpContext.User.Identity?.Name;
             await _securityService.UpdateUserRoleAsync(id, request.Role, admin!);
             return Ok();
        }

        [HttpPost("user/{id}/status")]
        public async Task<IActionResult> ToggleStatus(Guid id, [FromBody] ToggleStatusRequest request)
        {
             var admin = HttpContext.User.Identity?.Name;
             await _securityService.ToggleUserStatusAsync(id, request.IsActive, admin!);
             return Ok();
        }
    }

    public class CreateUserRequest { 
        public string UserName { get; set; } = "";
        public string Email { get; set; } = "";
        public UserRole Role { get; set; } 
    }
    public class UpdateRoleRequest { public UserRole Role { get; set; } }
    public class ToggleStatusRequest { public bool IsActive { get; set; } }
}
