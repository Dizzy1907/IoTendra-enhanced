using MediatR;

namespace IoTendra.Application.Features.Users.Commands.CreateUser
{
    public record CreateUserCommand(
        string UserName,
        string Email,
        Guid? RoleId,
        string? Preferences
    ) : IRequest<CreateUserCommandResponse>;

    public record CreateUserCommandResponse(
        bool Success,
        string Message,
        Guid? UserId = null
    );
}
