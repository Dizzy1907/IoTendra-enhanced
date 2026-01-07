using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]

    public class RoleController : ControllerBase
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;

        public RoleController(IApplicationDbContext context, IAuditLogRepository auditLog)
        {
            _context = context;
            _auditLog = auditLog;
        }

        [HttpGet]
        public async Task<IActionResult> GetRoles()
        {
            var roles = await _context.Roles
                .Include(r => r.Permissions)
                .ThenInclude(rp => rp.Permission)
                .OrderBy(r => r.Name)
                .ToListAsync();

            var roleDtos = new List<object>();

            foreach (var r in roles)
            {
                // Count users with this role
                // Note: This relies on User entity having a RoleId or similar relationship. 
                // Assuming User entity has a Role property or RoleId linking to Role entity.
                // We'll check the User entity definition if this fails, but typically:
                var count = await _context.Users.CountAsync(u => u.RoleId == r.Id);

                roleDtos.Add(new { 
                    id = r.Id, 
                    name = r.Name, 
                    description = r.Description ?? r.Name, 
                    isActive = r.IsActive,
                    icon = GetIconForRole(r.Name),
                    category = GetCategoryForRole(r.Name),
                    userCount = count,
                    isEditable = !r.IsSystemRole
                });
            }
            
            return Ok(roleDtos);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetRoleById(Guid id)
        {
            var role = await _context.Roles
                .Include(r => r.Permissions)
                .ThenInclude(rp => rp.Permission)
                .FirstOrDefaultAsync(r => r.Id == id);

            if (role == null) return NotFound(new { message = "Role not found" });

            // Frontend'in beklediği formata dönüştür
            // Permissions nesnesini dinamik hale getirmek frontend değişikliği gerektirir.
            // Şimdilik uyumluluk için eski yapıyı simüle ediyoruz ama veritabanından gelen gerçek verilerle.
            
            var permissions = new {
                canManageUsers = HasPermission(role, "User.Manage"),
                canManageRoles = HasPermission(role, "Role.Manage"),
                canManageDevices = HasPermission(role, "Device.Manage"),
                canManageRooms = HasPermission(role, "Room.Manage"),
                canViewReports = HasPermission(role, "Report.View"),
                canManageSystem = HasPermission(role, "System.Manage")
            };

            return Ok(new {
                id = role.Id,
                name = role.Name,
                description = role.Description,
                isActive = role.IsActive,
                permissions = permissions,
                allowedRooms = role.GetAllowedRoomIds(),
                allowedDevices = role.GetAllowedDeviceIds(),
                isEditable = !role.IsSystemRole
            });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRole(Guid id, [FromBody] UpdateRoleRequest request)
        {
            var role = await _context.Roles
                .Include(r => r.Permissions)
                .FirstOrDefaultAsync(r => r.Id == id);
            
            if (role == null) return NotFound();
            if (role.IsSystemRole) return BadRequest("System roles cannot be modified.");

            // Update basic details
            role.UpdateDetails(request.Name ?? role.Name, request.Description);
            
            // Update permissions
            var permissionMappings = new Dictionary<string, string>
            {
                { "canManageUsers", "User.Manage" },
                { "canManageRoles", "Role.Manage" },
                { "canManageDevices", "Device.Manage" },
                { "canManageRooms", "Room.Manage" },
                { "canViewReports", "Report.View" },
                { "canManageSystem", "System.Manage" }
            };

            var requestedPerms = new Dictionary<string, bool>
            {
                { "User.Manage", request.Permissions?.CanManageUsers ?? false },
                { "Role.Manage", request.Permissions?.CanManageRoles ?? false },
                { "Device.Manage", request.Permissions?.CanManageDevices ?? false },
                { "Room.Manage", request.Permissions?.CanManageRooms ?? false },
                { "Report.View", request.Permissions?.CanViewReports ?? false },
                { "System.Manage", request.Permissions?.CanManageSystem ?? false }
            };

            // Get all permissions from DB
            var allPermissions = await _context.Permissions.ToListAsync();
            
            foreach (var (permName, shouldHave) in requestedPerms)
            {
                var permission = allPermissions.FirstOrDefault(p => p.Name == permName);
                if (permission == null) continue;

                var existingRolePerm = role.Permissions.FirstOrDefault(rp => rp.PermissionId == permission.Id);

                if (shouldHave && existingRolePerm == null)
                {
                    // Add permission
                    var newRolePerm = new Domain.Entities.RolePermission(role.Id, permission.Id, true);
                    _context.RolePermissions.Add(newRolePerm);
                }
                else if (!shouldHave && existingRolePerm != null)
                {
                    // Remove permission
                    _context.RolePermissions.Remove(existingRolePerm);
                }
                else if (shouldHave && existingRolePerm != null && !existingRolePerm.IsGranted)
                {
                    // Re-enable permission
                    existingRolePerm.TogglePermission(true);
                }
            }
            
            // Update allowed rooms and devices
            role.UpdateAccessLists(request.AllowedRooms, request.AllowedDevices);
            
            await _context.SaveChangesAsync(CancellationToken.None);

            // Log the update
            var adminUser = HttpContext.User.Identity?.Name ?? "admin";
            await _auditLog.InsertAsync(new AuditLog(
                adminUser,
                "ROLE_UPDATED",
                role.Name,
                $"Role permissions and access updated"
            ));

            return Ok(new { message = "Role updated successfully" });
        }

        [HttpGet("rooms")]
        public async Task<IActionResult> GetRooms()
        {
            // Standard rooms availability
            var standardRooms = new[]
            {
                new { Name = "Garage", Icon = "🚗" },
                new { Name = "Sitting Room", Icon = "🛋️" },
                new { Name = "Living Room", Icon = "🛋️" },
                new { Name = "Bedroom", Icon = "🛏️" },
                new { Name = "Kids Room", Icon = "🧒" },
                new { Name = "Kitchen", Icon = "🍳" },
                new { Name = "Bathroom", Icon = "🚿" },
                new { Name = "Hallway", Icon = "🚪" }
            };

            // Get real device counts from DB
            var deviceCounts = await _context.Devices
                .Where(d => d.IsActive && d.Room != null)
                .GroupBy(d => d.Room)
                .Select(g => new { Room = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Room, x => x.Count);

            var result = standardRooms.Select((r, index) => new 
            {
                id = (index + 1).ToString(),
                name = r.Name,
                icon = r.Icon,
                deviceCount = deviceCounts.ContainsKey(r.Name) ? deviceCounts[r.Name] : 0
            });
            
            return Ok(result);
        }

        [HttpGet("devices")]
        public async Task<IActionResult> GetDevices()
        {
            var devices = await _context.Devices
                .Where(d => d.IsActive)
                .Select(d => new {
                    id = d.Id,
                    name = d.Name,
                    type = d.Type.ToString(),
                    room = d.Room ?? "Unknown",
                    serialNumber = d.SerialNumber
                })
                .ToListAsync();
            
            return Ok(devices);
        }
        private bool HasPermission(Domain.Entities.Role role, string permissionName)
        {
             if (role.IsSystemRole && role.Type == Domain.Entities.RoleType.SystemAdmin) return true;
             return role.Permissions.Any(rp => rp.Permission.Name == permissionName && rp.IsGranted);
        }

        private string GetIconForRole(string roleName)
        {
            return roleName switch
            {
                "SystemAdmin" => "⚙️",
                "TenantAdmin" => "👑",
                "Manager" => "👨‍💼",
                "Operator" => "🔧",
                "Viewer" => "👁️",
                "Child" => "👶",
                _ => "👤"
            };
        }

        private string GetCategoryForRole(string roleName)
        {
             return roleName switch
            {
                "SystemAdmin" => "System",
                "TenantAdmin" => "Management",
                "Manager" => "Management",
                "Operator" => "Operations",
                "Viewer" => "Access",
                "Child" => "Family",
                _ => "Custom"
            };
        }
    }

    public class UpdateRoleRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public RolePermissions Permissions { get; set; } = new();
        public string[] AllowedRooms { get; set; } = Array.Empty<string>();
        public string[] AllowedDevices { get; set; } = Array.Empty<string>();
    }

    public class CreateRoleRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public RolePermissions Permissions { get; set; } = new();
        public string[] AllowedRooms { get; set; } = Array.Empty<string>();
        public string[] AllowedDevices { get; set; } = Array.Empty<string>();
    }

    public class RolePermissions
    {
        public bool CanManageUsers { get; set; }
        public bool CanManageRoles { get; set; }
        public bool CanManageDevices { get; set; }
        public bool CanManageRooms { get; set; }
        public bool CanViewReports { get; set; }
        public bool CanManageSystem { get; set; }
    }
}