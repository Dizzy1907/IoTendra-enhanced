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
                Room = d.Room
            }).ToList();
            
            return Ok(result);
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

            // The role name is the JWT role claim, so a rename would grant or remove access.
            if (request.Name != role.Name)
                return BadRequest(new { message = "Roles cannot be renamed" });

            var success = await _roleService.UpdateRoleAsync(
                id,
                request.Name,
                request.Description,
                request.IsActive,
                request.AllowedRooms?.ToArray(),
                request.AllowedDevices?.ToArray()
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

            await _roleService.DeleteRoleAsync(id);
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
