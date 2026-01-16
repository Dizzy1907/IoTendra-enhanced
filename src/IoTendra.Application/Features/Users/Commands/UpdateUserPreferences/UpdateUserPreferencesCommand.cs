using MediatR;
using System;

namespace IoTendra.Application.Features.Users.Commands.UpdateUserPreferences
{
    /// <summary>
    /// Command to update user preferences
    /// </summary>
    public record UpdateUserPreferencesCommand(Guid UserId, string Preferences) : IRequest<UpdateUserPreferencesResponse>;

    /// <summary>
    /// Response for updating user preferences
    /// </summary>
    public class UpdateUserPreferencesResponse
    {
        public bool Success { get; init; }
        public string Message { get; init; } = string.Empty;
    }
}
