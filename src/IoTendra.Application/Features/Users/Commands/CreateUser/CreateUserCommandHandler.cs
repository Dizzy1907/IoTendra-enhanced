using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Users.Commands.CreateUser
{
    public class CreateUserCommandHandler : IRequestHandler<CreateUserCommand, CreateUserCommandResponse>
    {
        private readonly IApplicationDbContext _context;
        private readonly IAuditLogRepository _auditLog;

        public CreateUserCommandHandler(
            IApplicationDbContext context,
            IAuditLogRepository auditLog)
        {
            _context = context;
            _auditLog = auditLog;
        }

        public async Task<CreateUserCommandResponse> Handle(CreateUserCommand request, CancellationToken cancellationToken)
        {
            try
            {
                // Check if username already exists
                var existingUser = await _context.Users
                    .FirstOrDefaultAsync(u => u.UserName == request.UserName, cancellationToken);

                if (existingUser != null)
                {
                    return new CreateUserCommandResponse(false, "Username already exists");
                }

                // Check if email already exists
                var existingEmail = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email == request.Email, cancellationToken);

                if (existingEmail != null)
                {
                    return new CreateUserCommandResponse(false, "Email already exists");
                }

                // Validate role
                if (!request.RoleId.HasValue)
                {
                    return new CreateUserCommandResponse(false, "Role is required");
                }

                var role = await _context.Roles.FindAsync(new object[] { request.RoleId.Value }, cancellationToken);
                if (role == null)
                {
                    return new CreateUserCommandResponse(false, "Invalid role");
                }

                // Get default tenant ID - use the first available tenant or system tenant
                var defaultTenant = await _context.Tenants.FirstOrDefaultAsync(cancellationToken);
                if (defaultTenant == null)
                {
                    return new CreateUserCommandResponse(false, "No tenant found. Please ensure system is properly initialized.");
                }

                // Create user with correct constructor
                // User starts in Pending_Activation state by default
                var user = new User(
                    request.UserName,
                    request.Email,
                    defaultTenant.Id,
                    request.RoleId.Value
                );

                // Don't set password - user will set it during activation
                // User stays in Pending_Activation state

                // Set preferences if provided
                if (!string.IsNullOrEmpty(request.Preferences))
                {
                    user.UpdatePreferences(request.Preferences);
                }

                _context.Users.Add(user);
                await _context.SaveChangesAsync(cancellationToken);

                // Log the action
                await _auditLog.InsertAsync(new AuditLog(
                    request.UserName,
                    "USER_CREATED",
                    null,
                    $"User provisioned with role: {role.Name}, awaiting activation"
                ), cancellationToken);

                return new CreateUserCommandResponse(
                    true,
                    $"User created successfully. They must activate their account via email.",
                    user.Id
                );
            }
            catch (Exception ex)
            {
                return new CreateUserCommandResponse(false, $"Failed to create user: {ex.Message}");
            }
        }

    }
}
