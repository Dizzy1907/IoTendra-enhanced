using MediatR;

namespace IoTendra.Application.Features.Users.Commands.UpdateUser
{
    public record UpdateUserCommand(
        Guid UserId,
        Guid? RoleId,
        string[]? AllowedRoomIds,
        Guid ActorId
    ) : IRequest<UpdateUserCommandResponse>;

    public record UpdateUserCommandResponse(
        bool Success,
        string Message
    );
}
