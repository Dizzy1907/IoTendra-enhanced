using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    /// <summary>
    /// Controller for managing roles.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class RoleController : ControllerBase
    {
        private readonly IRoleService _roleService;
        private readonly IApplicationDbContext _context;

        public RoleController(IRoleService roleService, IApplicationDbContext context)
        {
            _roleService = roleService ?? throw new ArgumentNullException(nameof(roleService));
            _context = context ?? throw new ArgumentNullException(nameof(context));
        }

        /// <summary>
        /// Gets all roles in the system.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<RoleDto>>> GetAll()
        {
            var roles = await _roleService.GetAllRolesAsync();

            // Get user counts per role
            var userCounts = await _context.Users
                .GroupBy(u => u.RoleId)
                .Select(g => new { RoleId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.RoleId, x => x.Count);

            var result = roles.Select(r => MapToDto(r, userCounts.GetValueOrDefault(r.Id, 0))).ToList();
            return Ok(result);
        }

        /// <summary>
        /// Gets a specific role by ID.
        /// </summary>
        [HttpGet("{id:guid}")]
        public async Task<ActionResult<RoleDto>> GetById(Guid id)
        {
            var role = await _roleService.GetRoleByIdAsync(id);
            if (role == null) 
                return NotFound(new { message = $"Role with ID {id} not found" });
            
            return Ok(MapToDto(role));
        }

        /// <summary>
        /// Gets all rooms for role assignment.
        /// </summary>
        [HttpGet("rooms")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<IEnumerable<RoomDto>>> GetRooms()
        {
            var rooms = await _roleService.GetAllRoomsAsync();
            var result = rooms.Select(room => new RoomDto
            {
                Id = room.Id.ToString(),
                Name = room.Name
            }).ToList();

            return Ok(result);
        }

        /// <summary>
        /// Gets all devices for role assignment.
        /// </summary>
        [HttpGet("devices")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<IEnumerable<DeviceDto>>> GetDevices()
        {
            var devices = await _roleService.GetAllDevicesAsync();
            var result = devices.Select(d => new DeviceDto
            {
                Id = d.Id.ToString(),
                Name = d.Name,
                Room = d.Room ?? ""
            }).ToList();
            
            return Ok(result);
        }

        // Never Admin: nobody can make a new admin role.
        private static bool TryWorksLike(string value, out RoleType type) =>
            Enum.TryParse(value, true, out type) && type is RoleType.Adult or RoleType.Child;

        private async Task<string?> CheckNameAsync(string name, string? description, Guid? except)
        {
            if (name.Length is < 1 or > 50) return "Give the role a name of 1 to 50 characters.";
            if (description?.Length > 200) return "The description is too long.";
            var lower = name.ToLowerInvariant();
            return await _context.Roles.AnyAsync(r => r.Name.ToLower() == lower && r.Id != except)
                ? "A role with this name already exists."
                : null;
        }

        /// <summary>
        /// Adds a role. It works like Adult (the whole home) or Child (only the rooms picked per person).
        /// </summary>
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Create([FromBody] UpdateRoleRequest request)
        {
            var name = request.Name?.Trim() ?? "";
            if (!TryWorksLike(request.Category ?? "", out var type))
                return BadRequest(new { message = "A role works like Adult or Child." });
            var problem = await CheckNameAsync(name, request.Description, null);
            if (problem != null) return BadRequest(new { message = problem });

            var role = await _roleService.CreateRoleAsync(name, type, type.ToString().ToLowerInvariant(), request.Description?.Trim());
            return Ok(MapToDto(role));
        }

        /// <summary>
        /// Updates a role's details and access settings.
        /// </summary>
        [HttpPut("{id:guid}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Update(Guid id, [FromBody] UpdateRoleRequest request)
        {
            var role = await _roleService.GetRoleByIdAsync(id);
            if (role == null)
                return NotFound(new { message = $"Role with ID {id} not found" });

            // The three built-in roles stay as they are; roles an Admin made can be renamed and changed.
            if (role.IsSystemRole && request.Name != role.Name)
                return BadRequest(new { message = "Built-in roles cannot be renamed" });

            var name = request.Name?.Trim() ?? "";
            var problem = await CheckNameAsync(name, request.Description, id);
            if (problem != null && !role.IsSystemRole) return BadRequest(new { message = problem });

            RoleType? type = null;
            if (!role.IsSystemRole && request.Category != null)
            {
                if (!TryWorksLike(request.Category, out var t)) return BadRequest(new { message = "A role works like Adult or Child." });
                type = t;
            }

            var success = await _roleService.UpdateRoleAsync(
                id,
                role.IsSystemRole ? role.Name : name,
                request.Description,
                request.IsActive,
                request.AllowedRooms?.ToArray(),
                request.AllowedDevices?.ToArray(),
                type
            );

            if (!success)
                return BadRequest(new { message = "Failed to update role" });

            return Ok(new { message = "Role updated successfully" });
        }

        /// <summary>
        /// Deletes a role. Only non-system roles can be deleted.
        /// </summary>
        [HttpDelete("{id:guid}")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Delete(Guid id)
        {
            var role = await _roleService.GetRoleByIdAsync(id);
            if (role == null)
                return NotFound(new { message = $"Role with ID {id} not found" });

            if (role.IsSystemRole)
                return BadRequest(new { message = "System roles cannot be deleted" });

            if (!await _roleService.DeleteRoleAsync(id))
                return BadRequest(new { message = "Give its users another role first." });
            return Ok(new { message = "Role deleted successfully" });
        }

        /// <summary>
        /// Maps a Role entity to RoleDto.
        /// </summary>
        private static RoleDto MapToDto(Role role, int userCount = 0)
        {
            var permissions = role.GetHardcodedPermissions();

            return new RoleDto
            {
                Id = role.Id.ToString(),
                Name = role.Name,
                Description = role.Description ?? string.Empty,
                IsActive = true,
                IsSystemRole = role.IsSystemRole,
                Icon = GetRoleIcon(role.Type),
                Category = role.Type.ToString(),
                UserCount = userCount,
                Permissions = new PermissionsDto
                {
                    CanManageUsers = permissions.Contains("User.Manage"),
                    CanManageRoles = permissions.Contains("Role.Manage"),
                    CanManageDevices = permissions.Contains("Device.Manage"),
                    CanManageRules = permissions.Contains("Device.Manage"), // Rules access same as devices
                    CanManageScenes = permissions.Contains("Device.Manage"), // Scenes access same as devices
                    CanManageSystem = permissions.Contains("System.Manage")
                },
                AllowedRooms = role.GetAllowedRoomIds().ToList(),
                AllowedDevices = role.GetAllowedDeviceIds().ToList()
            };
        }

        /// <summary>
        /// Gets the icon for a role type.
        /// </summary>
        private static string GetRoleIcon(RoleType type)
        {
            return type switch
            {
                RoleType.Admin => "👑",
                RoleType.Adult => "👤",
                RoleType.Child => "👶",
                _ => "👤"
            };
        }
    }

    /// <summary>
    /// Data Transfer Object for Role.
    /// </summary>
    public record RoleDto
    {
        public string Id { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
        public string Description { get; init; } = string.Empty;
        public bool IsActive { get; init; }
        public bool IsSystemRole { get; init; }
        public string Icon { get; init; } = string.Empty;
        public string Category { get; init; } = string.Empty;
        public int UserCount { get; init; }
        public PermissionsDto Permissions { get; init; } = new();
        public List<string> AllowedRooms { get; init; } = new();
        public List<string> AllowedDevices { get; init; } = new();
    }

    public record PermissionsDto
    {
        public bool CanManageUsers { get; init; }
        public bool CanManageRoles { get; init; }
        public bool CanManageDevices { get; init; }
        public bool CanManageRules { get; init; }
        public bool CanManageScenes { get; init; }
        public bool CanManageSystem { get; init; }
    }

    /// <summary>
    /// Data Transfer Object for Room.
    /// </summary>
    public record RoomDto
    {
        public string Id { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
    }

    /// <summary>
    /// Data Transfer Object for Device.
    /// </summary>
    public record DeviceDto
    {
        public string Id { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
        public string Room { get; init; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for updating a role.
    /// </summary>
    public record UpdateRoleRequest
    {
        public string Name { get; init; } = string.Empty;
        public string Description { get; init; } = string.Empty;
        public bool IsActive { get; init; }
        public string? Category { get; init; } // "Adult" or "Child": what the role works like
        public UpdateRolePermissionsDto? Permissions { get; init; }
        public List<string>? AllowedRooms { get; init; }
        public List<string>? AllowedDevices { get; init; }
    }

    public record UpdateRolePermissionsDto
    {
        public bool CanManageUsers { get; init; }
        public bool CanManageRoles { get; init; }
        public bool CanManageDevices { get; init; }
        public bool CanManageRules { get; init; }
        public bool CanManageScenes { get; init; }
        public bool CanManageSystem { get; init; }
    }
}
