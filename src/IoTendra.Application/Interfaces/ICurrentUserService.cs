using System;

namespace IoTendra.Application.Interfaces
{
    /// <summary>
    /// Service for accessing current authenticated user information
    /// </summary>
    public interface ICurrentUserService
    {
        /// <summary>
        /// Gets the current user's ID
        /// </summary>
        Guid UserId { get; }

        /// <summary>
        /// Gets the current user's name
        /// </summary>
        string UserName { get; }

        /// <summary>
        /// Gets the current user's email
        /// </summary>
        string? Email { get; }

        /// <summary>
        /// Gets the current user's role
        /// </summary>
        string? Role { get; }

        /// <summary>
        /// Checks if the user is authenticated
        /// </summary>
        bool IsAuthenticated { get; }
    }
}
