using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using MediatR;
using IoTendra.Application.DTOs;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IMediator _mediator;
        private readonly IApplicationDbContext _context;
        private readonly IEmailService _emailService;
        private readonly ILogger<AuthController> _logger;

        public AuthController(
            IMediator mediator,
            IApplicationDbContext context,
            IEmailService emailService,
            ILogger<AuthController> logger)
        {
            _mediator = mediator;
            _context = context;
            _emailService = emailService;
            _logger = logger;
        }

        [HttpPost("register")]
        [AllowAnonymous]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            // TODO: Create RegisterCommand and handler
            return Ok(new { message = "Registration endpoint - needs CQRS implementation" });
        }

        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            try
            {
                var command = new IoTendra.Application.Features.Auth.Commands.Login.LoginCommand(
                    request.Username,
                    request.Password,
                    request.SelectedUserId
                );

                var response = await _mediator.Send(command);

                return Ok(new
                {
                    success = true,
                    token = response.Token,
                    user = response.User
                });
            }
            catch (IoTendra.Application.Common.Exceptions.UnauthorizedException ex)
            {
                return Unauthorized(new { success = false, message = ex.Message });
            }
            catch (IoTendra.Application.Common.Exceptions.ValidationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Login error");
                return StatusCode(500, new { success = false, message = "An error occurred during login" });
            }
        }

        [HttpPost("initiate-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> InitiateActivation([FromBody] InitiateActivationRequest request)
        {
            try
            {
                // Find user by email
                var user = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email.ToLower() == request.Email.ToLower());

                if (user == null)
                {
                    // Don't reveal if user exists or not for security
                    return Ok(new { success = true, message = "If an account exists with this email, an activation code has been sent." });
                }

                // Check if user is in pending activation state
                if (user.State != UserState.Pending_Activation)
                {
                    return BadRequest(new { success = false, message = "This account is already activated or disabled." });
                }

                // Generate a 6-digit activation code
                var random = new Random();
                var activationCode = random.Next(100000, 999999).ToString();
                var expiresAt = DateTime.UtcNow.AddMinutes(15);

                // Store the activation code
                user.SetActivationCode(activationCode, expiresAt);
                await _context.SaveChangesAsync(CancellationToken.None);

                // Send email with activation code
                await _emailService.SendActivationCodeAsync(user.Email, user.UserName, activationCode);

                _logger.LogInformation("Activation code sent to {Email}", user.Email);

                return Ok(new { success = true, message = "Activation code sent to your email." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error initiating activation for {Email}", request.Email);
                return StatusCode(500, new { success = false, message = "Failed to send activation code. Please try again." });
            }
        }

        [HttpPost("complete-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> CompleteActivation([FromBody] CompleteActivationRequest request)
        {
            try
            {
                // Find user by email
                var user = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email.ToLower() == request.Email.ToLower());

                if (user == null)
                {
                    return BadRequest(new { success = false, message = "Invalid email or activation code." });
                }

                // Check if user is in pending activation state
                if (user.State != UserState.Pending_Activation)
                {
                    return BadRequest(new { success = false, message = "This account is already activated." });
                }

                // Verify activation code
                if (string.IsNullOrEmpty(user.ActivationCode) || user.ActivationCode != request.Code)
                {
                    return BadRequest(new { success = false, message = "Invalid activation code." });
                }

                // Check if code is expired
                if (user.ActivationCodeExpires.HasValue && user.ActivationCodeExpires.Value < DateTime.UtcNow)
                {
                    return BadRequest(new { success = false, message = "Activation code has expired. Please request a new one." });
                }

                // Validate password strength
                if (!IsPasswordStrong(request.NewPassword))
                {
                    return BadRequest(new {
                        success = false,
                        message = "Password must be at least 8 characters with uppercase, lowercase, number, and special character."
                    });
                }

                // Hash password and activate user
                var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
                user.Activate(passwordHash);
                await _context.SaveChangesAsync(CancellationToken.None);

                _logger.LogInformation("User {Username} activated successfully", user.UserName);

                return Ok(new { success = true, message = "Account activated successfully. You can now log in." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error completing activation for {Email}", request.Email);
                return StatusCode(500, new { success = false, message = "Failed to activate account. Please try again." });
            }
        }

        [HttpPost("request-email-code")]
        public async Task<IActionResult> RequestEmailCode([FromBody] RequestEmailCodeRequest request)
        {
            // TODO: Create RequestEmailCodeCommand and handler
            return Ok(new { message = "Email code endpoint - needs CQRS implementation" });
        }

        [HttpPost("verify-email-code")]
        public async Task<IActionResult> VerifyEmailCode([FromBody] VerifyEmailCodeRequest request)
        {
            // TODO: Create VerifyEmailCodeCommand and handler
            return Ok(new { message = "Verify email endpoint - needs CQRS implementation" });
        }

        [HttpPost("verify-otp")]
        public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpRequest request)
        {
            // TODO: Create VerifyOtpCommand and handler
            return Ok(new { message = "Verify OTP endpoint - needs CQRS implementation" });
        }

        [HttpPost("test-email")]
        public async Task<IActionResult> TestEmail([FromBody] TestEmailRequest request)
        {
            try
            {
                await _emailService.SendActivationCodeAsync(request.Email, "Test User", "123456");
                return Ok(new { success = true, message = "Test email sent successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Test email failed");
                return StatusCode(500, new { success = false, message = ex.Message });
            }
        }

        private static bool IsPasswordStrong(string password)
        {
            if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
                return false;

            bool hasUpper = password.Any(char.IsUpper);
            bool hasLower = password.Any(char.IsLower);
            bool hasDigit = password.Any(char.IsDigit);
            bool hasSpecial = password.Any(ch => !char.IsLetterOrDigit(ch));

            return hasUpper && hasLower && hasDigit && hasSpecial;
        }
    }

    public class TestEmailRequest
    {
        public string Email { get; set; } = string.Empty;
    }
}
