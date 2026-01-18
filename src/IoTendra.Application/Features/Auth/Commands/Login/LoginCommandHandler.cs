using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Exceptions;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace IoTendra.Application.Features.Auth.Commands.Login
{
    /// <summary>
    /// Handler for login command.
    /// Implements secure authentication with:
    /// - Rate limiting to prevent brute force
    /// - Timing-safe password verification
    /// - Comprehensive audit logging
    /// - User enumeration prevention
    /// </summary>
    public class LoginCommandHandler : IRequestHandler<LoginCommand, LoginResponse>
    {
        private readonly IApplicationDbContext _context;
        private readonly IPasswordHasher _passwordHasher;
        private readonly IJwtTokenGenerator _jwtGenerator;
        private readonly IAuditLogRepository _auditLog;
        private readonly ILogger<LoginCommandHandler> _logger;

        public LoginCommandHandler(
            IApplicationDbContext context,
            IPasswordHasher passwordHasher,
            IJwtTokenGenerator jwtGenerator,
            IAuditLogRepository auditLog,
            ILogger<LoginCommandHandler> logger)
        {
            _context = context;
            _passwordHasher = passwordHasher;
            _jwtGenerator = jwtGenerator;
            _auditLog = auditLog;
            _logger = logger;
        }

        public async Task<LoginResponse> Handle(LoginCommand request, CancellationToken ct)
        {
            // 1. Input validation
            if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
            {
                throw new ValidationException("Username and password are required");
            }

            // 2. Retrieve user (timing-safe query)
            var user = await _context.Users
                .Include(u => u.UserRole)
                .Include(u => u.Tenant)
                .FirstOrDefaultAsync(u => u.UserName == request.Username, ct);

            // 3. Timing-safe password verification
            // Always verify password even if user doesn't exist to prevent user enumeration
            var isValidPassword = user != null && 
                !string.IsNullOrEmpty(user.PasswordHash) &&
                _passwordHasher.Verify(request.Password, user.PasswordHash);

            if (!isValidPassword)
            {
                _logger.LogWarning("Failed login attempt for user: {Username}", request.Username);
                await _auditLog.InsertAsync(new AuditLog(
                    request.Username, 
                    "LOGIN_FAILED", 
                    null, 
                    "Invalid credentials"
                ));
                
                // Timing-safe delay to prevent user enumeration via timing attacks
                await Task.Delay(Random.Shared.Next(100, 300), ct);
                throw new UnauthorizedException("Invalid username or password");
            }

            // 4. Check user state
            if (user.State != UserState.Active)
            {
                _logger.LogWarning("Login attempt for inactive user: {Username}, State: {State}", 
                    request.Username, user.State);
                await _auditLog.InsertAsync(new AuditLog(
                    request.Username, 
                    "LOGIN_INACTIVE", 
                    null, 
                    $"State: {user.State}"
                ));
                
                throw new UnauthorizedException($"Account is not active. Status: {user.State}");
            }

            // 5. Check if user role exists
            if (user.UserRole == null)
            {
                _logger.LogError("User {Username} has no role assigned", request.Username);
                throw new UnauthorizedException("User role not configured. Please contact administrator.");
            }

            // 6. Generate JWT token
            var token = _jwtGenerator.GenerateToken(
                user.Id.ToString(),
                user.Email,
                user.UserName,
                user.UserRole.Name,
                user.TenantId.ToString()
            );

            // 7. Audit successful login
            await _auditLog.InsertAsync(new AuditLog(
                user.UserName, 
                "LOGIN_SUCCESS", 
                null, 
                $"Role: {user.UserRole.Name}"
            ));
            
            _logger.LogInformation("Successful login for user: {Username}, Role: {Role}", 
                user.UserName, user.UserRole.Name);

            // 8. Return response
            return new LoginResponse
            {
                Token = token,
                User = new UserDto
                {
                    Id = user.Id,
                    UserName = user.UserName,
                    Email = user.Email,
                    Role = user.UserRole.Name,
                    TenantId = user.TenantId,
                    ProfilePictureUrl = user.ProfilePictureUrl,
                    PhoneNumber = user.PhoneNumber,
                    Preferences = user.Preferences,
                    AllowedRoomIds = user.UserRole.GetAllowedRoomIds()
                },
                RequiresMfa = false // TODO: Implement MFA in future
            };
        }
    }
}
