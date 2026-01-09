namespace IoTendra.Infrastructure.Services
{
    /// <summary>
    /// BCrypt-based password hasher implementation.
    /// Uses BCrypt.Net library for secure password hashing.
    /// </summary>
    public class BcryptPasswordHasher : IoTendra.Application.Common.Interfaces.IPasswordHasher
    {
        public string Hash(string password)
        {
            if (string.IsNullOrEmpty(password))
                throw new ArgumentNullException(nameof(password));

            return BCrypt.Net.BCrypt.HashPassword(password);
        }

        public bool Verify(string password, string hash)
        {
            if (string.IsNullOrEmpty(password) || string.IsNullOrEmpty(hash))
                return false;

            try
            {
                return BCrypt.Net.BCrypt.Verify(password, hash);
            }
            catch
            {
                // Return false for any BCrypt verification errors
                return false;
            }
        }
    }
}
