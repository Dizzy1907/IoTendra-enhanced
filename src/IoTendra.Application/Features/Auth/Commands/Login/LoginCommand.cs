using MediatR;

namespace IoTendra.Application.Features.Auth.Commands.Login
{
    /// <summary>
    /// Login command for user authentication.
    /// </summary>
    public record LoginCommand(string Username, string Password, Guid? SelectedUserId) 
        : IRequest<LoginResponse>;

    /// <summary>
    /// Login response containing JWT token and user information.
    /// </summary>
    public class LoginResponse
    {
        public string Token { get; init; } = string.Empty;
        public UserDto User { get; init; } = null!;
        public bool RequiresMfa { get; init; }
    }

    /// <summary>
    /// User DTO for login response.
    /// </summary>
    public class UserDto
    {
        public Guid Id { get; init; }
        public string UserName { get; init; } = string.Empty;
        public string Email { get; init; } = string.Empty;
        public string Role { get; init; } = string.Empty;
        public Guid TenantId { get; init; }
        public string? ProfilePictureUrl { get; init; }
        public string? PhoneNumber { get; init; }
        public string? Preferences { get; init; }
        public string[]? AllowedRoomIds { get; init; }
    }
}
