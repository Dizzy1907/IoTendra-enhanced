using FluentValidation;

namespace IoTendra.Application.Common.Validators
{
    /// <summary>
    /// Reusable password strength validator for consistent password requirements across the application.
    /// </summary>
    public class PasswordValidator : AbstractValidator<string>
    {
        public PasswordValidator()
        {
            RuleFor(password => password)
                .NotEmpty()
                .WithMessage("Password is required")
                .MinimumLength(8)
                .WithMessage("Password must be at least 8 characters long")
                .Must(HaveUpperCase)
                .WithMessage("Password must contain at least one uppercase letter")
                .Must(HaveLowerCase)
                .WithMessage("Password must contain at least one lowercase letter")
                .Must(HaveDigit)
                .WithMessage("Password must contain at least one number")
                .Must(HaveSpecialCharacter)
                .WithMessage("Password must contain at least one special character (!@#$%^&*()_+-=[]{}|;:,.<>?)");
        }

        private bool HaveUpperCase(string password)
        {
            return password.Any(char.IsUpper);
        }

        private bool HaveLowerCase(string password)
        {
            return password.Any(char.IsLower);
        }

        private bool HaveDigit(string password)
        {
            return password.Any(char.IsDigit);
        }

        private bool HaveSpecialCharacter(string password)
        {
            return password.Any(ch => !char.IsLetterOrDigit(ch));
        }
    }
}
