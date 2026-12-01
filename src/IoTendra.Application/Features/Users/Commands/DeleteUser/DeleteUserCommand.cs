using MediatR;

namespace IoTendra.Application.Features.Users.Commands.DeleteUser
{
    public record DeleteUserCommand(
        Guid UserId,
        Guid ActorId
    ) : IRequest<DeleteUserCommandResponse>;

    public record DeleteUserCommandResponse(
        bool Success,
        string Message
    );
}
