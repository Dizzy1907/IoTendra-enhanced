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
        public string? RoleId { get; set; } // Accept as string to handle frontend sending string GUIDs
        public string? Preferences { get; set; }

        public Guid? GetRoleIdAsGuid()
        {
            if (string.IsNullOrEmpty(RoleId)) return null;
            if (Guid.TryParse(RoleId, out var guid)) return guid;
            return null;
        }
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
