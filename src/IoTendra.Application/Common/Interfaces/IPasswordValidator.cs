namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Password validation interface for checking password strength requirements.
    /// Single Responsibility: Only validates password strength, doesn't hash or verify.
    /// </summary>
    public interface IPasswordValidator
    {
        /// <summary>
        /// Validates if a password meets the security requirements.
        /// </summary>
        /// <param name="password">The password to validate</param>
        /// <returns>True if password meets all requirements</returns>
        bool IsStrong(string password);

        /// <summary>
        /// Gets the validation error message for a weak password.
        /// </summary>
        string GetRequirementsMessage();
    }
}
