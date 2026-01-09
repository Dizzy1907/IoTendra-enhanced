using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.SmartScenes.Commands.UpdateSceneRoleAccess
{
    public class UpdateSceneRoleAccessCommand : IRequest<bool>
    {
        public Guid Id { get; set; }
        public Guid[] AllowedRoleIds { get; set; }

        public UpdateSceneRoleAccessCommand(Guid id, Guid[] allowedRoleIds)
        {
            Id = id;
            AllowedRoleIds = allowedRoleIds;
        }
    }

    public class UpdateSceneRoleAccessCommandHandler : IRequestHandler<UpdateSceneRoleAccessCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public UpdateSceneRoleAccessCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(UpdateSceneRoleAccessCommand request, CancellationToken cancellationToken)
        {
            var scene = await _context.SmartScenes.FindAsync(new object[] { request.Id }, cancellationToken);
            if (scene == null) return false;

            scene.UpdateAllowedRoles(request.AllowedRoleIds);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
