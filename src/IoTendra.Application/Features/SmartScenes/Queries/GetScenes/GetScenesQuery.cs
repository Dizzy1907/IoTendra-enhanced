using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.SmartScenes.Queries.GetScenes
{
    public class GetScenesQuery : IRequest<List<SmartSceneDto>>
    {
        public Guid UserId { get; set; }

        public GetScenesQuery(Guid userId)
        {
            UserId = userId;
        }
    }

    public class GetScenesQueryHandler : IRequestHandler<GetScenesQuery, List<SmartSceneDto>>
    {
        private readonly IApplicationDbContext _context;

        private readonly IPermissionService _permissions;

        public GetScenesQueryHandler(IApplicationDbContext context, IPermissionService permissions)
        {
            _permissions = permissions;
            _context = context;
        }

        public async Task<List<SmartSceneDto>> Handle(GetScenesQuery request, CancellationToken cancellationToken)
        {
            var user = await _context.Users
                .Include(u => u.UserRole)
                .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);
            
            if (user?.UserRole == null) return new List<SmartSceneDto>();

            var allScenes = await _context.SmartScenes.ToListAsync(cancellationToken);
            
            var devices = await _context.Devices.ToListAsync(cancellationToken);
            var accessible = await _permissions.GetAccessibleDeviceIdsAsync(request.UserId);
            var result = allScenes
                .Where(scene => SceneAccess.CanUse(scene, user.UserRole, devices, accessible))
                .Select(s => new SmartSceneDto
                {
                    Id = s.Id,
                    Name = s.Name,
                    Description = s.Description,
                    ImageUrl = s.ImageUrl,
                    RoomName = s.RoomName,
                    IsEnabled = s.IsEnabled,
                    TemplateType = s.TemplateType,
                    CronExpression = s.CronExpression,
                    TargetDeviceId = s.TargetDeviceId,
                    ActionCommand = s.ActionCommand,
                    ConfigJson = s.ConfigJson ?? "{}",
                    AllowedRoleIds = s.GetAllowedRoleIds()
                }).ToList();
            
            return result;
        }
    }
}
