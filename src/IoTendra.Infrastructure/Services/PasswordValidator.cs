using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>
    /// Password validation implementation.
    /// Validates password strength according to security requirements.
    /// </summary>
    public class PasswordValidator : IPasswordValidator
    {
        private const int MinimumLength = 8;

        public bool IsStrong(string password)
        {
            if (string.IsNullOrWhiteSpace(password) || password.Length < MinimumLength)
                return false;

            bool hasUpper = password.Any(char.IsUpper);
            bool hasLower = password.Any(char.IsLower);
            bool hasDigit = password.Any(char.IsDigit);
            bool hasSpecial = password.Any(ch => !char.IsLetterOrDigit(ch));

            return hasUpper && hasLower && hasDigit && hasSpecial;
        }

        public string GetRequirementsMessage()
        {
            return $"Password must be at least {MinimumLength} characters with uppercase, lowercase, number, and special character.";
        }
    }
}
