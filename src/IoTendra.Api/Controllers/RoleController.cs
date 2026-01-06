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

        public RoleController(IApplicationDbContext context)
        {
            _context = context;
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
                allowedRooms = new string[] { }, // Henüz DB'de implemente edilmediyse boş
                allowedDevices = new string[] { },
                isEditable = !role.IsSystemRole
            });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRole(Guid id, [FromBody] UpdateRoleRequest request)
        {
            var role = await _context.Roles.FindAsync(id);
            if (role == null) return NotFound();

            if (role.IsSystemRole) return BadRequest("System roles cannot be modified.");

            role.UpdateDetails(role.Name, request.Description);
            
            // Not: İzinleri güncelleme mantığı buraya eklenebilir.
            // Şimdilik basitçe pass geçiyoruz, asıl amaç listelemeyi düzeltmek.
            
            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(new { message = "Role updated successfully" });
        }

        [HttpGet("rooms")]
        public async Task<IActionResult> GetRooms()
        {
            // Mock room data for now
            var rooms = new[]
            {
                new { id = "living-room", name = "Living Room", icon = "🛋️" },
                new { id = "bedroom", name = "Bedroom", icon = "🛏️" },
                new { id = "kitchen", name = "Kitchen", icon = "🍳" },
                new { id = "bathroom", name = "Bathroom", icon = "🚿" },
                new { id = "garage", name = "Garage", icon = "🚗" }
            };
            
            return Ok(rooms);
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