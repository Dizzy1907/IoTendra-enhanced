using System;

namespace IoTendra.Application.DTOs
{
    /// <summary>
    /// Request DTO for adding a security email
    /// </summary>
    public class AddSecurityEmailRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for creating a new user
    /// </summary>
    public class CreateUserRequest
    {
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public Guid? RoleId { get; set; }
        public string? Preferences { get; set; }
    }

    /// <summary>
    /// Request DTO for updating user preferences
    /// </summary>
    public class UpdateUserPreferencesRequest
    {
        public string Preferences { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for updating a user
    /// </summary>
    public class UpdateUserRequest
    {
        public Guid? RoleId { get; set; }
        public string[]? AllowedRoomIds { get; set; }
    }
}
