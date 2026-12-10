using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using MediatR;
using IoTendra.Application.DTOs;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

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
        private readonly IPasswordHasher _passwordHasher;
        private readonly IPasswordValidator _passwordValidator;

        public AuthController(
            IMediator mediator,
            IApplicationDbContext context,
            IEmailService emailService,
            ILogger<AuthController> logger,
            IPasswordHasher passwordHasher,
            IPasswordValidator passwordValidator)
        {
            _mediator = mediator;
            _context = context;
            _emailService = emailService;
            _logger = logger;
            _passwordHasher = passwordHasher;
            _passwordValidator = passwordValidator;
        }

        private static readonly IoTendra.Application.Common.Services.FailedAttempts CodeFailures = new();
        private string CodeKey(string email) => $"{HttpContext?.Connection.RemoteIpAddress}|{email}";

        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            try
            {
                var command = new IoTendra.Application.Features.Auth.Commands.Login.LoginCommand(
                    request.Username,
                    request.Password,
                    request.SelectedUserId,
                    HttpContext.Connection.RemoteIpAddress?.ToString()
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

        /// <summary>Hands a signed-in person a fresh token, so someone who keeps using the app is never signed out. A bad or expired token never gets here.</summary>
        [HttpPost("refresh")]
        [Authorize]
        public IActionResult Refresh([FromServices] IJwtTokenGenerator jwt)
        {
            var id = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
            var name = User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value;
            var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
            if (id == null || email == null || name == null || role == null) return Unauthorized();
            // A session can be renewed for 30 days after the real sign-in, then the person logs in again.
            var since = long.TryParse((User.FindFirst("sid_iat") ?? User.FindFirst("iat"))?.Value, out var s) ? s : 0;
            if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() - since > 30L * 24 * 3600) return Unauthorized();
            return Ok(new { token = jwt.GenerateToken(id, email, name, role, since) });
        }

        [HttpPost("initiate-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> InitiateActivation([FromBody] InitiateActivationRequest request)
        {
            try
            {
                // Find user by email
                var user = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email.ToLower() == request.Email.ToLowerInvariant());

                // One answer for an unknown email and for an account that is not waiting for activation: nothing tells them apart.
                if (user == null || user.State != UserState.Pending_Activation)
                    return Ok(new { success = true, message = "If this account is waiting for activation, a code has been sent to its email." });

                // Generate a 6-digit activation code using cryptographic RNG
                var activationCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
                var expiresAt = DateTime.UtcNow.AddMinutes(15);

                // Store the activation code
                user.SetActivationCode(activationCode, expiresAt);
                await _context.SaveChangesAsync(CancellationToken.None);

                // Send email with activation code
                await _emailService.SendActivationCodeAsync(user.Email, user.UserName, activationCode);

                _logger.LogInformation("Activation code sent to {Email}", user.Email);

                return Ok(new { success = true, message = "If this account is waiting for activation, a code has been sent to its email." });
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
                if (CodeFailures.IsLocked(CodeKey(request.Email), DateTime.UtcNow))
                    return BadRequest(new { success = false, message = "Too many wrong codes. Try again in 15 minutes." });

                // Find user by email
                var user = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email.ToLower() == request.Email.ToLowerInvariant());

                if (user == null)
                {
                    CodeFailures.Failed(CodeKey(request.Email), DateTime.UtcNow);
                    return BadRequest(new { success = false, message = "Invalid email or activation code." });
                }

                // Check if user is in pending activation state
                if (user.State != UserState.Pending_Activation)
                {
                    return BadRequest(new { success = false, message = "This account is already activated." });
                }

                // Verify activation code
                if (string.IsNullOrEmpty(user.ActivationCode) || request.Code == null
                    || !CryptographicOperations.FixedTimeEquals(System.Text.Encoding.UTF8.GetBytes(user.ActivationCode), System.Text.Encoding.UTF8.GetBytes(request.Code)))
                {
                    CodeFailures.Failed(CodeKey(request.Email), DateTime.UtcNow);
                    return BadRequest(new { success = false, message = "Invalid activation code." });
                }

                // Check if code is expired
                if (user.ActivationCodeExpires.HasValue && user.ActivationCodeExpires.Value < DateTime.UtcNow)
                {
                    return BadRequest(new { success = false, message = "Activation code has expired. Please request a new one." });
                }

                // Validate password strength (using injected validator - DIP compliant)
                if (!_passwordValidator.IsStrong(request.NewPassword))
                {
                    return BadRequest(new {
                        success = false,
                        message = _passwordValidator.GetRequirementsMessage()
                    });
                }

                // Hash password and activate user (using injected hasher - DIP compliant)
                var passwordHash = _passwordHasher.Hash(request.NewPassword);
                user.Activate(passwordHash);
                await _context.SaveChangesAsync(CancellationToken.None);
                CodeFailures.Clear(CodeKey(request.Email));

                _logger.LogInformation("User {Username} activated successfully", user.UserName);

                return Ok(new { success = true, message = "Account activated successfully. You can now log in." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error completing activation for {Email}", request.Email);
                return StatusCode(500, new { success = false, message = "Failed to activate account. Please try again." });
            }
        }

#if DEBUG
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
#endif

    }

    public class TestEmailRequest
    {
        public string Email { get; set; } = string.Empty;
    }
}
