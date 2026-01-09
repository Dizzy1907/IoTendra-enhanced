namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Password hasher interface for secure password hashing and verification.
    /// Implementations should use BCrypt or Argon2.
    /// </summary>
    public interface IPasswordHasher
    {
        /// <summary>
        /// Hashes a password using a secure algorithm (BCrypt).
        /// </summary>
        string Hash(string password);

        /// <summary>
        /// Verifies a password against a stored hash.
        /// Uses timing-safe comparison to prevent timing attacks.
        /// </summary>
        bool Verify(string password, string hash);
    }
}
