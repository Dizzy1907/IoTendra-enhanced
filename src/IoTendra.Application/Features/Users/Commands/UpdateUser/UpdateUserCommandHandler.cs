using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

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

                // Update allowed rooms if provided (for Child role)
                if (request.AllowedRoomIds != null && request.AllowedRoomIds.Length > 0)
                {
                    // Parse existing preferences or create new
                    var prefs = new Dictionary<string, object>();
                    if (!string.IsNullOrEmpty(user.Preferences))
                    {
                        try
                        {
                            prefs = JsonSerializer.Deserialize<Dictionary<string, object>>(user.Preferences) 
                                ?? new Dictionary<string, object>();
                        }
                        catch { }
                    }

                    prefs["allowedRoomIds"] = request.AllowedRoomIds;
                    user.UpdatePreferences(JsonSerializer.Serialize(prefs));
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
