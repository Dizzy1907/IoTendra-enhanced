using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class EmailVerificationOtp : BaseEntity
    {
        public string Email { get; private set; }
        public string OtpHash { get; private set; }
        public DateTime ExpiresAt { get; private set; }
        public int AttemptCount { get; private set; }
        public bool IsUsed { get; private set; }

        private EmailVerificationOtp() 
        {
            Email = string.Empty;
            OtpHash = string.Empty;
        }

        public EmailVerificationOtp(string email, string otpHash)
        {
            Id = Guid.NewGuid();
            Email = email;
            OtpHash = otpHash;
            ExpiresAt = DateTime.UtcNow.AddMinutes(10);
            AttemptCount = 0;
            IsUsed = false;
        }

        public void IncrementAttempt() => AttemptCount++;
        public void MarkAsUsed() => IsUsed = true;
        public bool IsExpired => DateTime.UtcNow > ExpiresAt;
        public bool HasExceededAttempts => AttemptCount >= 5;
    }
}