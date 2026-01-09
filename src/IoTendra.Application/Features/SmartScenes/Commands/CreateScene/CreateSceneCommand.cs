using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Text.Json;

namespace IoTendra.Application.Features.SmartScenes.Commands.CreateScene
{
    public class CreateSceneCommand : IRequest<List<Guid>>
    {
        public CreateSmartSceneCommandDto SceneData { get; set; }

        public CreateSceneCommand(CreateSmartSceneCommandDto sceneData)
        {
            SceneData = sceneData;
        }
    }

    public class CreateSceneCommandHandler : IRequestHandler<CreateSceneCommand, List<Guid>>
    {
        private readonly IApplicationDbContext _context;

        public CreateSceneCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<Guid>> Handle(CreateSceneCommand request, CancellationToken cancellationToken)
        {
            var data = request.SceneData;
            var createdIds = new List<Guid>();

            // COMPLEX SCENE LOGIC (Single Record)
            if (data.Config != null)
            {
                // Normalize Config Rooms
                if (data.RoomNames != null && data.RoomNames.Any())
                {
                    data.Config.RoomNames = data.RoomNames;
                }

                var json = JsonSerializer.Serialize(data.Config);
                var roomLabel = data.Config.RoomNames.Count > 1 ? "Multi-Room" : data.Config.RoomNames.FirstOrDefault() ?? "General";
                
                var scene = new SmartScene(
                    data.Name,
                    roomLabel,
                    data.TemplateType,
                    Guid.Empty, // Virtual
                    "AssumeControl",
                    data.CronExpression ?? ""
                );
                
                if (!string.IsNullOrEmpty(data.ImageUrl))
                {
                     scene.UpdateDetails(data.Name, data.Description ?? "", data.ImageUrl);
                }
                
                scene.UpdateConfig(json);
                if (data.AllowedRoleIds != null && data.AllowedRoleIds.Any())
                {
                    scene.UpdateAllowedRoles(data.AllowedRoleIds);
                }
                _context.SmartScenes.Add(scene);
                createdIds.Add(scene.Id);
            }
            // LEGACY LOGIC (Per Room)
            else 
            {
                var roomsToProcess = data.RoomNames ?? new List<string>();
                if (!roomsToProcess.Any() && !string.IsNullOrEmpty(data.RoomName))
                {
                    roomsToProcess.Add(data.RoomName);
                }

                if (!roomsToProcess.Any())
                {
                     throw new ArgumentException("At least one room must be selected.");
                }

                foreach (var roomName in roomsToProcess)
                {
                    Guid targetDeviceId = Guid.Empty;
                    var devicesInRoom = await _context.Devices
                        .Where(d => d.Room == roomName)
                        .ToListAsync(cancellationToken);

                    Device? matchedDevice = null;
                    
                    if (data.TemplateType == SceneTemplateType.GoodMorning)
                         matchedDevice = devicesInRoom.FirstOrDefault(d => d.Name.Contains("Curtain", StringComparison.OrdinalIgnoreCase) || d.MqttTopic.Contains("curtain"));
                    else if (data.TemplateType == SceneTemplateType.CinemaMode)
                         matchedDevice = devicesInRoom.FirstOrDefault(d => d.Name.Contains("Light", StringComparison.OrdinalIgnoreCase) || d.MqttTopic.Contains("light"));
                    else
                         matchedDevice = devicesInRoom.FirstOrDefault();

                    if (matchedDevice != null) targetDeviceId = matchedDevice.Id;

                    var scene = new SmartScene(
                        data.Name,
                        roomName,
                        data.TemplateType,
                        targetDeviceId,
                        data.ActionCommand ?? "ACTIVATE",
                        data.CronExpression ?? ""
                    );
                    
                    if (!string.IsNullOrEmpty(data.ImageUrl))
                        scene.UpdateDetails(data.Name, data.Description ?? "", data.ImageUrl);

                    if (data.AllowedRoleIds != null && data.AllowedRoleIds.Any())
                    {
                        scene.UpdateAllowedRoles(data.AllowedRoleIds);
                    }

                    _context.SmartScenes.Add(scene);
                    createdIds.Add(scene.Id);
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return createdIds;
        }
    }
}
