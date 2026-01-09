using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using MediatR;
using IoTendra.Application.DTOs;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IMediator _mediator;

        public AuthController(IMediator mediator)
        {
            _mediator = mediator;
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
                // Log the error but don't expose internal details
                return StatusCode(500, new { success = false, message = "An error occurred during login" });
            }
        }

        [HttpPost("initiate-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> InitiateActivation([FromBody] InitiateActivationRequest request)
        {
            // TODO: Create InitiateActivationCommand and handler
            return Ok(new { message = "Activation endpoint - needs CQRS implementation" });
        }

        [HttpPost("complete-activation")]
        [AllowAnonymous]
        public async Task<IActionResult> CompleteActivation([FromBody] CompleteActivationRequest request)
        {
            // TODO: Create CompleteActivationCommand and handler
            return Ok(new { message = "Complete activation endpoint - needs CQRS implementation" });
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
        public async Task<IActionResult> TestEmail([FromBody] dynamic request)
        {
            // TODO: Create TestEmailCommand and handler
            return Ok(new { message = "Test email endpoint - needs CQRS implementation" });
        }
    }
}
