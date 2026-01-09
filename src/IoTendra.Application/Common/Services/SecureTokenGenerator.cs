using System.Security.Cryptography;

namespace IoTendra.Application.Common.Services
{
    /// <summary>
    /// Secure token generator using PBKDF2 with salt for activation tokens.
    /// Implements timing-safe verification to prevent timing attacks.
    /// </summary>
    public interface ISecureTokenGenerator
    {
        /// <summary>
        /// Generates a cryptographically secure random activation token.
        /// </summary>
        string GenerateActivationToken();

        /// <summary>
        /// Hashes a token using PBKDF2 with a random salt.
        /// </summary>
        /// <param name="token">The plaintext token to hash</param>
        /// <returns>Base64-encoded salt+hash combination</returns>
        string HashToken(string token);

        /// <summary>
        /// Verifies a token against a stored hash using timing-safe comparison.
        /// </summary>
        /// <param name="token">The plaintext token to verify</param>
        /// <param name="storedHash">The stored hash to compare against</param>
        /// <returns>True if token matches, false otherwise</returns>
        bool VerifyToken(string token, string storedHash);
    }

    public class SecureTokenGenerator : ISecureTokenGenerator
    {
        private const int TokenByteSize = 32;
        private const int SaltByteSize = 16;
        private const int HashByteSize = 32;
        private const int Iterations = 100000; // PBKDF2 iterations (OWASP recommendation)

        public string GenerateActivationToken()
        {
            var tokenBytes = RandomNumberGenerator.GetBytes(TokenByteSize);
            return Convert.ToBase64String(tokenBytes);
        }

        public string HashToken(string token)
        {
            if (string.IsNullOrEmpty(token))
                throw new ArgumentNullException(nameof(token));

            // Generate random salt
            var salt = RandomNumberGenerator.GetBytes(SaltByteSize);
            
            // Derive key using PBKDF2
            var hash = Rfc2898DeriveBytes.Pbkdf2(
                token,
                salt,
                Iterations,
                HashAlgorithmName.SHA256,
                HashByteSize
            );

            // Combine salt + hash for storage
            var combined = new byte[SaltByteSize + HashByteSize];
            Buffer.BlockCopy(salt, 0, combined, 0, SaltByteSize);
            Buffer.BlockCopy(hash, 0, combined, SaltByteSize, HashByteSize);

            return Convert.ToBase64String(combined);
        }

        public bool VerifyToken(string token, string storedHash)
        {
            if (string.IsNullOrEmpty(token))
                return false;

            if (string.IsNullOrEmpty(storedHash))
                return false;

            try
            {
                var combined = Convert.FromBase64String(storedHash);

                if (combined.Length != SaltByteSize + HashByteSize)
                    return false;

                // Extract salt
                var salt = new byte[SaltByteSize];
                Buffer.BlockCopy(combined, 0, salt, 0, SaltByteSize);

                // Extract stored hash
                var storedHashBytes = new byte[HashByteSize];
                Buffer.BlockCopy(combined, SaltByteSize, storedHashBytes, 0, HashByteSize);

                // Compute hash of provided token
                var computedHash = Rfc2898DeriveBytes.Pbkdf2(
                    token,
                    salt,
                    Iterations,
                    HashAlgorithmName.SHA256,
                    HashByteSize
                );

                // Timing-safe comparison (prevents timing attacks)
                return CryptographicOperations.FixedTimeEquals(storedHashBytes, computedHash);
            }
            catch
            {
                // Return false for any errors (invalid base64, etc.)
                return false;
            }
        }
    }
}
