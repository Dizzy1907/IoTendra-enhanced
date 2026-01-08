using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]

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
        public async Task<IActionResult> GetRoles([FromQuery] bool assignableOnly = false)
        {
            var rolesQuery = _context.Roles
                .Include(r => r.Permissions)
                .ThenInclude(rp => rp.Permission);
            
            var roles = await rolesQuery.ToListAsync();
            
            // Filter Admin role if assignableOnly
            if (assignableOnly)
            {
                roles = roles.Where(r => r.Type != Domain.Entities.RoleType.Admin).ToList();
            }
            
            roles = roles.OrderBy(r => r.Name).ToList();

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

        [HttpPost]
        public async Task<IActionResult> CreateRole([FromBody] CreateRoleRequest request)
        {
            // Validate role name
            if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Length < 2 || request.Name.Length > 50)
            {
                return BadRequest(new { message = "Role name must be between 2 and 50 characters" });
            }
            
            // Validate role name is unique
            var existingRole = await _context.Roles.FirstOrDefaultAsync(r => r.Name == request.Name);
            if (existingRole != null)
            {
                return BadRequest(new { message = "A role with this name already exists" });
            }

            // Create new role (always as non-system role)
            var newRole = new Domain.Entities.Role(
                request.Name,
                Domain.Entities.RoleType.Adult, // Default to Adult type for custom roles
                request.Name.ToLower().Replace(" ", "-"),
                request.Description,
                isSystemRole: false
            );

            _context.Roles.Add(newRole);
            await _context.SaveChangesAsync(CancellationToken.None);

            // Log the creation
            var adminUser = HttpContext.User.Identity?.Name ?? "admin";
            await _auditLog.InsertAsync(new AuditLog(
                adminUser,
                "ROLE_CREATED",
                newRole.Name,
                $"New custom role created"
            ));

            return Ok(new { message = "Role created successfully", roleId = newRole.Id });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRole(Guid id, [FromBody] UpdateRoleRequest request)
        {
            var role = await _context.Roles
                .Include(r => r.Permissions)
                .FirstOrDefaultAsync(r => r.Id == id);
            
            if (role == null) return NotFound();
            
            // SECURITY: Prevent modifying system roles
            // EXCEPTION: Child and Adult roles are system roles but we allow customizing them
            bool isProtected = (role.IsSystemRole && role.Type != Domain.Entities.RoleType.Child && role.Type != Domain.Entities.RoleType.Adult) || 
                                role.Type == Domain.Entities.RoleType.Admin || 
                                role.Type == Domain.Entities.RoleType.HomeOwner;

            if (isProtected)
            {
                await _auditLog.InsertAsync(new AuditLog(
                    HttpContext.User.Identity?.Name ?? "Unknown",
                    "SECURITY_VIOLATION",
                    role.Name,
                    $"Attempted to modify system role {role.Name} (blocked)"
                ));
                
                Console.WriteLine($"[SECURITY] Blocked attempt to modify system role {role.Name}");
                
                return BadRequest(new { message = "Cannot modify system roles (Admin/HomeOwner). This attempt has been logged." });
            }
            
            // ADMIN PROTECTION: Cannot edit Admin role
            if (role.Type == Domain.Entities.RoleType.Admin)
            {
                return BadRequest(new { message = "The Admin role cannot be modified" });
            }
            
            // Allow Child/Adult to pass this check too
            if (role.IsSystemRole && role.Type != Domain.Entities.RoleType.Child && role.Type != Domain.Entities.RoleType.Adult) 
                 return BadRequest(new { message = "System roles cannot be modified" });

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

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteRole(Guid id)
        {
            var role = await _context.Roles
                .Include(r => r.Users)
                .FirstOrDefaultAsync(r => r.Id == id);
            
            if (role == null) return NotFound(new { message = "Role not found" });
            
            // SECURITY: Prevent deletion of system roles
            if (role.IsSystemRole || role.Type == Domain.Entities.RoleType.Admin || 
                role.Type == Domain.Entities.RoleType.HomeOwner || 
                role.Type == Domain.Entities.RoleType.Adult || 
                role.Type == Domain.Entities.RoleType.Child)
            {
                await _auditLog.InsertAsync(new AuditLog(
                    HttpContext.User.Identity?.Name ?? "Unknown",
                    "SECURITY_VIOLATION",
                    role.Name,
                    $"Attempted to delete system role {role.Name} (blocked)"
                ));
                
                Console.WriteLine($"[SECURITY] Blocked attempt to delete system role {role.Name}");
                
                return BadRequest(new { message = "Cannot delete system roles. This attempt has been logged." });
            }
            
            // ADMIN PROTECTION: Cannot delete Admin role (redundant but explicit)
            if (role.Type == Domain.Entities.RoleType.Admin)
            {
                return BadRequest(new { message = "The Admin role cannot be deleted" });
            }
            
            // Cannot delete system roles
            if (role.IsSystemRole)
            {
                return BadRequest(new { message = "System roles cannot be deleted" });
            }
            
            // Cannot delete roles that have users assigned
            var userCount = await _context.Users.CountAsync(u => u.RoleId == id);
            if (userCount > 0)
            {
                return BadRequest(new { message = $"Cannot delete role. {userCount} user(s) are assigned to this role" });
            }
            
            _context.Roles.Remove(role);
            await _context.SaveChangesAsync(CancellationToken.None);
            
            // Log the deletion
            var adminUser = HttpContext.User.Identity?.Name ?? "admin";
            await _auditLog.InsertAsync(new AuditLog(
                adminUser,
                "ROLE_DELETED",
                role.Name,
                $"Role deleted"
            ));
            
            return Ok(new { message = "Role deleted successfully" });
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
             if (role.IsSystemRole && role.Type == Domain.Entities.RoleType.Admin) return true;
             return role.Permissions.Any(rp => rp.Permission.Name == permissionName && rp.IsGranted);
        }

        private string GetIconForRole(string roleName)
        {
            return roleName switch
            {
                "Admin" => "⚙️",
                "System Admin" => "⚙️",
                "HomeOwner" => "👑",
                "Tenant Admin" => "👑",
                "Adult" => "👨‍💼",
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
                "Admin" => "System",
                "System Admin" => "System",
                "HomeOwner" => "Management",
                "Tenant Admin" => "Management",
                "Adult" => "Management",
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