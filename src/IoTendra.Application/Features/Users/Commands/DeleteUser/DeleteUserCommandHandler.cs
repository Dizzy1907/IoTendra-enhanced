using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Users.Commands.DeleteUser
{
    public class DeleteUserCommandHandler : IRequestHandler<DeleteUserCommand, DeleteUserCommandResponse>
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;

        public DeleteUserCommandHandler(
            IApplicationDbContext context,
            IAuditLogRepository auditLog)
        {
            _context = context;
            _auditLog = auditLog;
        }

        public async Task<DeleteUserCommandResponse> Handle(DeleteUserCommand request, CancellationToken cancellationToken)
        {
            try
            {
                var user = await _context.Users
                    .Include(u => u.UserRole)
                    .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);

                if (user == null)
                {
                    return new DeleteUserCommandResponse(false, "User not found");
                }

                if (user.Id == request.ActorId)
                {
                    return new DeleteUserCommandResponse(false, "You can't delete your own account");
                }

                // Prevent deleting system admin
                if (user.UserName == "admin")
                {
                    return new DeleteUserCommandResponse(false, "Cannot delete the system admin user");
                }

                if (await AdminRules.IsLastActiveAdmin(_context, user, cancellationToken))
                {
                    return new DeleteUserCommandResponse(false, "The last admin can't be deleted");
                }

                var userName = user.UserName;
                var userEmail = user.Email;

                // Remove the user
                _context.Users.Remove(user);
                await _context.SaveChangesAsync(cancellationToken);

                // Log the action
                await _auditLog.InsertAsync(new AuditLog(
                    userName,
                    "USER_DELETED",
                    null,
                    $"User {userName} ({userEmail}) was deleted"
                ), cancellationToken);

                return new DeleteUserCommandResponse(true, "User deleted successfully");
            }
            catch (Exception ex)
            {
                return new DeleteUserCommandResponse(false, $"Failed to delete user: {ex.Message}");
            }
        }
    }
}
