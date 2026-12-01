using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.SmartScenes.Commands.ToggleScene
{
    public class ToggleSceneCommand : IRequest<bool>
    {
        public Guid Id { get; set; }
        public bool IsEnabled { get; set; }

        public Guid UserId { get; set; }

        public ToggleSceneCommand(Guid id, bool isEnabled, Guid userId)
        {
            UserId = userId;
            Id = id;
            IsEnabled = isEnabled;
        }
    }

    public class ToggleSceneCommandHandler : IRequestHandler<ToggleSceneCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        private readonly IPermissionService _permissions;

        public ToggleSceneCommandHandler(IApplicationDbContext context, IPermissionService permissions)
        {
            _permissions = permissions;
            _context = context;
        }

        public async Task<bool> Handle(ToggleSceneCommand request, CancellationToken cancellationToken)
        {
            var scene = await _context.SmartScenes.FindAsync(new object[] { request.Id }, cancellationToken);
            if (scene == null) return false;

            // A scene the user may not use looks the same as a missing one.
            var user = await _context.Users.Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);
            if (user?.UserRole == null) return false;
            var devices = await _context.Devices.ToListAsync(cancellationToken);
            if (!SceneAccess.CanUse(scene, user.UserRole, devices, await _permissions.GetAccessibleDeviceIdsAsync(user.Id)))
                return false;

            scene.Toggle(request.IsEnabled);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
