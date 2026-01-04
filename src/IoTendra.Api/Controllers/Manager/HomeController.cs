using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using System.Security.Claims;

namespace IoTendra.Api.Controllers.Manager
{
    [ApiController]
    [Route("api/manager/[controller]")]
    [Authorize]
    public class HomeController : ControllerBase
    {
        private readonly IoTendra.Application.Common.Interfaces.IAuthorizationService _authorizationService;
        private readonly IDeviceService _deviceService;

        public HomeController(
            IoTendra.Application.Common.Interfaces.IAuthorizationService authorizationService,
            IDeviceService deviceService)
        {
            _authorizationService = authorizationService;
            _deviceService = deviceService;
        }

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            var userId = Guid.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "");
            
            if (!await _authorizationService.HasPermissionAsync(userId, "device:view"))
                return Forbid();

            var accessibleSubAccounts = await _authorizationService.GetAccessibleSubAccountsAsync(userId);
            
            return Ok(new
            {
                Title = "Home Management",
                UserRole = "Home Owner",
                AccessibleRooms = accessibleSubAccounts.Count,
                AvailableFeatures = new[]
                {
                    "Device Management",
                    "User Management",
                    "Room Configuration",
                    "Automation Rules",
                    "Reports"
                }
            });
        }

        [HttpGet("users")]
        public async Task<IActionResult> GetManagedUsers()
        {
            var userId = Guid.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "");
            
            if (!await _authorizationService.HasPermissionAsync(userId, "user:view"))
                return Forbid();

            // Mock data - replace with real implementation
            return Ok(new[]
            {
                new { Id = Guid.NewGuid(), Name = "John Doe", Role = "Operator", Room = "Living Room" },
                new { Id = Guid.NewGuid(), Name = "Jane Smith", Role = "Viewer", Room = "Kitchen" },
                new { Id = Guid.NewGuid(), Name = "Little Tom", Role = "Child", Room = "Kids Room" }
            });
        }

        [HttpPost("users")]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request)
        {
            var userId = Guid.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "");
            
            if (!await _authorizationService.HasPermissionAsync(userId, "user:create"))
                return Forbid();

            // Validate that manager can only create certain roles
            var allowedRoles = new[] { "Manager", "Operator", "Viewer", "Child" };
            if (!allowedRoles.Contains(request.Role))
                return BadRequest("You can only create Manager, Operator, Viewer, or Child roles");

            return Ok(new { message = "User created successfully", userId = Guid.NewGuid() });
        }
    }

    public class CreateUserRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public Guid? SubAccountId { get; set; }
    }
}