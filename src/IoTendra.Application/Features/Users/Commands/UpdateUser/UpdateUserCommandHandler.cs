using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Users.Commands.UpdateUser
{
    public class UpdateUserCommandHandler : IRequestHandler<UpdateUserCommand, UpdateUserCommandResponse>
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;

        public UpdateUserCommandHandler(
            IApplicationDbContext context,
            IAuditLogRepository auditLog)
        {
            _context = context;
            _auditLog = auditLog;
        }

        public async Task<UpdateUserCommandResponse> Handle(UpdateUserCommand request, CancellationToken cancellationToken)
        {
            try
            {
                var user = await _context.Users.FindAsync(new object[] { request.UserId }, cancellationToken);
                if (user == null)
                {
                    return new UpdateUserCommandResponse(false, "User not found");
                }

                if (user.Id == request.ActorId)
                {
                    return new UpdateUserCommandResponse(false, "You can't change your own account here");
                }

                if (request.RoleId.HasValue && request.RoleId.Value != user.RoleId)
                {
                    // The built-in account is set back to Admin at every start.
                    if (user.UserName == "admin")
                        return new UpdateUserCommandResponse(false, "The built-in admin account can't be changed");
                    if (await AdminRules.IsLastActiveAdmin(_context, user, cancellationToken))
                        return new UpdateUserCommandResponse(false, "The last admin can't be changed");
                }

                // Update role if provided
                if (request.RoleId.HasValue)
                {
                    var role = await _context.Roles.FindAsync(new object[] { request.RoleId.Value }, cancellationToken);
                    if (role == null)
                    {
                        return new UpdateUserCommandResponse(false, "Invalid role");
                    }

                    user.UpdateRole(request.RoleId.Value);
                }

                // null = not sent; an empty list takes all rooms away
                if (request.AllowedRoomIds != null)
                {
                    user.SetAllowedRoomIds(request.AllowedRoomIds);
                }

                await _context.SaveChangesAsync(cancellationToken);

                // Log the action
                await _auditLog.InsertAsync(new AuditLog(
                    user.UserName,
                    "USER_UPDATED",
                    null,
                    $"User role/permissions updated"
                ), cancellationToken);

                return new UpdateUserCommandResponse(true, "User updated successfully");
            }
            catch (Exception ex)
            {
                return new UpdateUserCommandResponse(false, $"Failed to update user: {ex.Message}");
            }
        }
    }
}
