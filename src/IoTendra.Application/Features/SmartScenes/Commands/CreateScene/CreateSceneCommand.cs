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

            if (data.Config == null) throw new ArgumentException("A scene needs its rooms and actions.");
            if (data.RoomNames != null && data.RoomNames.Any())
            {
                data.Config.RoomNames = data.RoomNames;
            }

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

            scene.UpdateConfig(JsonSerializer.Serialize(data.Config));
            if (data.AllowedRoleIds != null && data.AllowedRoleIds.Any())
            {
                scene.UpdateAllowedRoles(data.AllowedRoleIds);
            }
            _context.SmartScenes.Add(scene);
            createdIds.Add(scene.Id);

            await _context.SaveChangesAsync(cancellationToken);
            return createdIds;
        }
    }
}
