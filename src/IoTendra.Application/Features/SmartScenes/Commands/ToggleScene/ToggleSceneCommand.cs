using MediatR;
using Microsoft.EntityFrameworkCore;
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

        public ToggleSceneCommand(Guid id, bool isEnabled)
        {
            Id = id;
            IsEnabled = isEnabled;
        }
    }

    public class ToggleSceneCommandHandler : IRequestHandler<ToggleSceneCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public ToggleSceneCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(ToggleSceneCommand request, CancellationToken cancellationToken)
        {
            var scene = await _context.SmartScenes.FindAsync(new object[] { request.Id }, cancellationToken);
            if (scene == null) return false;

            scene.Toggle(request.IsEnabled);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
