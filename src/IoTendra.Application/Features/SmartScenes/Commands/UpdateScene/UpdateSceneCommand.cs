using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Text.Json;

namespace IoTendra.Application.Features.SmartScenes.Commands.UpdateScene
{
    public class UpdateSceneCommand : IRequest<bool>
    {
        public Guid Id { get; set; }
        public UpdateSmartSceneCommandDto SceneData { get; set; }

        public UpdateSceneCommand(Guid id, UpdateSmartSceneCommandDto sceneData)
        {
            Id = id;
            SceneData = sceneData;
        }
    }

    public class UpdateSceneCommandHandler : IRequestHandler<UpdateSceneCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public UpdateSceneCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(UpdateSceneCommand request, CancellationToken cancellationToken)
        {
            var scene = await _context.SmartScenes.FindAsync(new object[] { request.Id }, cancellationToken);
            if (scene == null) return false;

            var data = request.SceneData;

            scene.UpdateDetails(data.Name, data.Description ?? "", data.ImageUrl ?? "");
            scene.UpdateSchedule(data.CronExpression ?? "");
            scene.Toggle(data.IsEnabled);

            if (data.Config != null)
            {
                var json = JsonSerializer.Serialize(data.Config);
                scene.UpdateConfig(json);
            }

            if (data.AllowedRoleIds != null)
            {
                scene.UpdateAllowedRoles(data.AllowedRoleIds);
            }

            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
