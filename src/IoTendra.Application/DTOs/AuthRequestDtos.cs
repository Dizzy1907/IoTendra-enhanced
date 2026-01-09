using System;
using System.Text.Json.Serialization;

namespace IoTendra.Application.DTOs
{
    /// <summary>
    /// Request DTO for user registration
    /// </summary>
    public class RegisterRequest
    {
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for user login
    /// </summary>
    public class LoginRequest
    {
        [JsonPropertyName("username")]
        public string Username { get; set; } = string.Empty;
        
        [JsonPropertyName("password")]
        public string Password { get; set; } = string.Empty;
        
        [JsonPropertyName("selectedUserId")]
        public Guid? SelectedUserId { get; set; }
    }

    /// <summary>
    /// Request DTO for setting a new password
    /// </summary>
    public class SetPasswordRequest
    {
        public string Username { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for initiating account activation
    /// </summary>
    public class InitiateActivationRequest
    {
        public string Username { get; set; } = "";
        public string Email { get; set; } = "";
    }

    /// <summary>
    /// Request DTO for completing account activation
    /// </summary>
    public class CompleteActivationRequest
    {
        public string Username { get; set; } = "";
        public string Email { get; set; } = "";
        public string Code { get; set; } = "";
        public string NewPassword { get; set; } = "";
    }

    /// <summary>
    /// Request DTO for requesting email verification code
    /// </summary>
    public class RequestEmailCodeRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for verifying email code
    /// </summary>
    public class VerifyEmailCodeRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Code { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request DTO for verifying OTP
    /// </summary>
    public class VerifyOtpRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Otp { get; set; } = string.Empty;
    }
}
