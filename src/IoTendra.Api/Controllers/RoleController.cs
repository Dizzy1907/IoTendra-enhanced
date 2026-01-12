using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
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

        public RoleController(IRoleService roleService)
        {
            _roleService = roleService ?? throw new ArgumentNullException(nameof(roleService));
        }

        /// <summary>
        /// Gets all roles in the system.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<RoleDto>>> GetAll()
        {
            var roles = await _roleService.GetAllRolesAsync();
            var result = roles.Select(MapToDto).ToList();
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
        /// Maps a Role entity to RoleDto.
        /// </summary>
        private static RoleDto MapToDto(Role role)
        {
            return new RoleDto
            {
                Id = role.Id.ToString(),
                Name = role.Name,
                Description = role.Description ?? string.Empty,
                IsActive = true,
                IsSystemRole = role.IsSystemRole,
                Icon = GetRoleIcon(role.Type),
                Category = role.Type.ToString()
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
                RoleType.HomeOwner => "🏠",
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
    }
}
