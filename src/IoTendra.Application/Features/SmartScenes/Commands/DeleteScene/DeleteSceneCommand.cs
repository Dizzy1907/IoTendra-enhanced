using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.SmartScenes.Commands.DeleteScene
{
    public class DeleteSceneCommand : IRequest<bool>
    {
        public Guid Id { get; set; }

        public DeleteSceneCommand(Guid id)
        {
            Id = id;
        }
    }

    public class DeleteSceneCommandHandler : IRequestHandler<DeleteSceneCommand, bool>
    {
        private readonly IApplicationDbContext _context;

        public DeleteSceneCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> Handle(DeleteSceneCommand request, CancellationToken cancellationToken)
        {
            var scene = await _context.SmartScenes.FindAsync(new object[] { request.Id }, cancellationToken);
            if (scene == null) return false;

            _context.SmartScenes.Remove(scene);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }
    }
}
