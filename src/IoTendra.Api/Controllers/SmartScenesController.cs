using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SmartScenesController : ControllerBase
    {
        private readonly IApplicationDbContext _context;

        public SmartScenesController(IApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
    public async Task<ActionResult<List<SmartScene>>> GetAll()
    {
        // Get current user's role
        var userId = Guid.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? Guid.Empty.ToString());
        var user = await _context.Users.Include(u => u.UserRole).FirstOrDefaultAsync(u => u.Id == userId);
        
        if (user?.UserRole == null) return Unauthorized();

        var allScenes = await _context.SmartScenes.ToListAsync();
        
        // Filter scenes based on role access
        var accessibleScenes = allScenes.Where(scene => scene.CanBeAccessedByRole(user.RoleId)).ToList();
        
        return accessibleScenes;
    }    

        [HttpGet("rooms")]
        public async Task<ActionResult<List<string>>> GetRooms()
        {
            // Get distinct rooms from Devices. 
            // Alternatively, if there was a Room entity we would use that.
            // Based on user request "Room selection area should fill from Rooms in DB".
            // Since there is no explicit Rooms DbSet in the context I viewed, 
            // but Devices have a "Room" string property.
            // Use distinct rooms from devices.
            
            var rooms = await _context.Devices
                .Where(d => !string.IsNullOrEmpty(d.Room))
                .Select(d => d.Room)
                .Distinct()
                .ToListAsync();
                
            return Ok(rooms);
        }

        [HttpGet("templates")]
        public ActionResult<List<object>> GetTemplates()
        {
            var templates = new List<object>
            {
                new { Type = SceneTemplateType.GoodMorning, AllowedSensors = new[] { "Curtain" }, Description = "Opens curtains in the morning." },
                new { Type = SceneTemplateType.CinemaMode, AllowedSensors = new[] { "Light" }, Description = "Dims lights for movies." },
                new { Type = SceneTemplateType.Away, AllowedSensors = new[] { "Motion", "WaterLeak" }, Description = "Monitors for activity and leaks." },
                new { Type = SceneTemplateType.Relax, AllowedSensors = new[] { "Temperature" }, Description = "Sets comfortable temperature." },
                new { Type = SceneTemplateType.Safety, AllowedSensors = new[] { "Smoke", "CO2" }, Description = "Monitors smoke and CO2 levels." },
                new { Type = SceneTemplateType.Custom, AllowedSensors = new[] { "Any" }, Description = "Custom configuration." }
            };
            return Ok(templates);
        }

        [HttpPost]
        public async Task<ActionResult<List<Guid>>> Create(CreateSmartSceneRequest request)
        {
            var createdIds = new List<Guid>();

            // COMPLEX SCENE LOGIC (Single Record)
            if (request.Config != null)
            {
                // Normalize Config Rooms
                if (request.RoomNames != null && request.RoomNames.Any())
                {
                    request.Config.RoomNames = request.RoomNames;
                }

                var json = System.Text.Json.JsonSerializer.Serialize(request.Config);
                var roomLabel = request.Config.RoomNames.Count > 1 ? "Multi-Room" : request.Config.RoomNames.FirstOrDefault() ?? "General";
                
                var scene = new SmartScene(
                    request.Name,
                    roomLabel,
                    request.TemplateType,
                    Guid.Empty, // Virtual
                    "AssumeControl",
                    request.CronExpression ?? ""
                );
                
                if (!string.IsNullOrEmpty(request.ImageUrl))
                {
                     scene.UpdateDetails(request.Name, request.Description ?? "", request.ImageUrl);
                }
                
                scene.UpdateConfig(json);
                if (request.AllowedRoleIds != null && request.AllowedRoleIds.Any())
                {
                    scene.UpdateAllowedRoles(request.AllowedRoleIds);
                }
                _context.SmartScenes.Add(scene);
                createdIds.Add(scene.Id);
            }
            // LEGACY LOGIC (Per Room)
            else 
            {
                var roomsToProcess = request.RoomNames ?? new List<string>();
                if (!roomsToProcess.Any() && !string.IsNullOrEmpty(request.RoomName))
                {
                    roomsToProcess.Add(request.RoomName);
                }

                if (!roomsToProcess.Any())
                {
                     return BadRequest("At least one room must be selected.");
                }

                foreach (var roomName in roomsToProcess)
                {
                    // [Existing Auto-binding Logic kept as fallback]
                    Guid targetDeviceId = Guid.Empty;
                    var devicesInRoom = await _context.Devices
                        .Where(d => d.Room == roomName)
                        .ToListAsync();

                    Device? matchedDevice = null;
                    // ... (Simplification: User provided logic is complex, 
                    // this legacy path is for simple one-device scenes)
                    // We can keep it or redirect to new logic.
                    // Assuming existing frontend uses this for simple templates.
                    
                    if (request.TemplateType == SceneTemplateType.GoodMorning)
                         matchedDevice = devicesInRoom.FirstOrDefault(d => d.Name.Contains("Curtain", StringComparison.OrdinalIgnoreCase) || d.MqttTopic.Contains("curtain"));
                    else if (request.TemplateType == SceneTemplateType.CinemaMode)
                         matchedDevice = devicesInRoom.FirstOrDefault(d => d.Name.Contains("Light", StringComparison.OrdinalIgnoreCase) || d.MqttTopic.Contains("light"));
                    else
                         matchedDevice = devicesInRoom.FirstOrDefault();

                    if (matchedDevice != null) targetDeviceId = matchedDevice.Id;

                    var scene = new SmartScene(
                        request.Name,
                        roomName,
                        request.TemplateType,
                        targetDeviceId,
                        request.ActionCommand ?? "ACTIVATE",
                        request.CronExpression ?? ""
                    );
                    
                    if (!string.IsNullOrEmpty(request.ImageUrl))
                        scene.UpdateDetails(request.Name, request.Description ?? "", request.ImageUrl);

                    if (request.AllowedRoleIds != null && request.AllowedRoleIds.Any())
                    {
                        scene.UpdateAllowedRoles(request.AllowedRoleIds);
                    }

                    _context.SmartScenes.Add(scene);
                    createdIds.Add(scene.Id);
                }
            }

            await _context.SaveChangesAsync(CancellationToken.None);

            return Ok(createdIds);
        }

        [HttpPut("{id}")]
        public async Task<ActionResult> Update(Guid id, UpdateSmartSceneRequest request)
        {
            var scene = await _context.SmartScenes.FindAsync(id);
            if (scene == null) return NotFound();

            scene.UpdateDetails(request.Name, request.Description, request.ImageUrl);
            scene.UpdateSchedule(request.CronExpression);
            scene.Toggle(request.IsEnabled);

            if (request.Config != null)
            {
                var json = System.Text.Json.JsonSerializer.Serialize(request.Config);
                scene.UpdateConfig(json);
            }

            if (request.AllowedRoleIds != null)
            {
                scene.UpdateAllowedRoles(request.AllowedRoleIds);
            }

            await _context.SaveChangesAsync(CancellationToken.None);
            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<ActionResult> Delete(Guid id)
        {
            var scene = await _context.SmartScenes.FindAsync(id);
            if (scene == null) return NotFound();

            _context.SmartScenes.Remove(scene);
            await _context.SaveChangesAsync(CancellationToken.None);
            return NoContent();
        }

        [HttpPatch("{id}/toggle")]
        public async Task<ActionResult> Toggle(Guid id, [FromBody] ToggleSmartSceneRequest request)
        {
            var scene = await _context.SmartScenes.FindAsync(id);
            if (scene == null) return NotFound();

            scene.Toggle(request.IsEnabled);
            await _context.SaveChangesAsync(CancellationToken.None);
            
            return Ok(new { id = scene.Id, isEnabled = scene.IsEnabled });
        }

        [HttpPatch("{id}/role-access")]
        public async Task<ActionResult> UpdateRoleAccess(Guid id, [FromBody] UpdateSceneRoleAccessRequest request)
        {
            var scene = await _context.SmartScenes.FindAsync(id);
            if (scene == null) return NotFound();

            // Update allowed roles (null or empty array means all roles can access)
            scene.UpdateAllowedRoles(request.AllowedRoleIds);
            await _context.SaveChangesAsync(CancellationToken.None);
            
            return Ok(new { id = scene.Id, allowedRoleIds = scene.GetAllowedRoleIds() });
        }

    }

    public class CreateSmartSceneRequest
    {
        [Required] public string Name { get; set; } = string.Empty;
        public string? RoomName { get; set; } // Legacy support
        public List<string>? RoomNames { get; set; } = new List<string>();
        public SceneTemplateType TemplateType { get; set; }
        public string? ActionCommand { get; set; }
        public string? CronExpression { get; set; }
        public string? ImageUrl { get; set; }
        public string? Description { get; set; }
        
        // NEW: Complex Config
        public IoTendra.Application.DTOs.SmartSceneConfig? Config { get; set; }

        // NEW: Role Access
        public Guid[]? AllowedRoleIds { get; set; }
    }

    public class UpdateSmartSceneRequest
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public string? CronExpression { get; set; }
        public bool IsEnabled { get; set; }
        public IoTendra.Application.DTOs.SmartSceneConfig? Config { get; set; }
        public Guid[]? AllowedRoleIds { get; set; }
    }

    public class ToggleSmartSceneRequest
    {
        public bool IsEnabled { get; set; }
    }

    public class UpdateSceneRoleAccessRequest
    {
        public Guid[]? AllowedRoleIds { get; set; }
    }
}
