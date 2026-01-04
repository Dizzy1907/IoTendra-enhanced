using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using System.Security.Claims;

namespace IoTendra.Api.Controllers.Admin
{
    [ApiController]
    [Route("api/admin/[controller]")]
    [Authorize]
    public class SystemController : ControllerBase
    {
        private readonly IoTendra.Application.Common.Interfaces.IAuthorizationService _authorizationService;
        private readonly IRoleService _roleService;
        private readonly IPermissionService _permissionService;

        public SystemController(
            IoTendra.Application.Common.Interfaces.IAuthorizationService authorizationService,
            IRoleService roleService,
            IPermissionService permissionService)
        {
            _authorizationService = authorizationService;
            _roleService = roleService;
            _permissionService = permissionService;
        }

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            var userId = Guid.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "");
            
            if (!await _authorizationService.HasPermissionAsync(userId, "system:view"))
                return Forbid();

            return Ok(new
            {
                Title = "System Administration",
                UserRole = "System Admin",
                AvailableFeatures = new[]
                {
                    "User Management",
                    "Role Management", 
                    "System Settings",
                    "Tenant Management",
                    "Device Inventory",
                    "System Monitoring"
                }
            });
        }

        [HttpPost("initialize")]
        public async Task<IActionResult> InitializeSystem()
        {
            var userId = Guid.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "");
            
            if (!await _authorizationService.HasPermissionAsync(userId, "system:manage"))
                return Forbid();

            await _permissionService.InitializeSystemPermissionsAsync();
            await _roleService.InitializeSystemRolesAsync();

            return Ok(new { message = "System initialized successfully" });
        }

        [HttpGet("stats")]
        public async Task<IActionResult> GetSystemStats()
        {
            var userId = Guid.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "");
            
            if (!await _authorizationService.HasPermissionAsync(userId, "system:view"))
                return Forbid();

            return Ok(new
            {
                TotalTenants = 15,
                TotalUsers = 245,
                TotalDevices = 1250,
                ActiveSessions = 89,
                SystemHealth = "Good"
            });
        }
    }
}