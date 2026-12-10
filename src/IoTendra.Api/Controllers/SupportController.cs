using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using System.Threading.Tasks;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Microsoft.AspNetCore.Authorization.Authorize]
    public class SupportController : ControllerBase
    {
        private readonly IEmailService _emailService;

        private readonly ILogger<SupportController> _logger;

        public SupportController(IEmailService emailService, ILogger<SupportController> logger)
        {
            _emailService = emailService;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> SendSupportTicket([FromBody] SupportRequest request)
        {
            if (request == null || string.IsNullOrWhiteSpace(request.Email) || 
                string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Message))
            {
                return BadRequest(new { message = "All fields are required." });
            }
            if (request.Email.Length > 200 || request.Title.Length > 200 || request.Message.Length > 5000)
                return BadRequest(new { message = "Too long." });

            try
            {
                await _emailService.SendSupportEmailAsync(request.Email, request.Title, request.Message);
                return Ok(new { message = "Support ticket sent successfully!" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Support email failed");
                return StatusCode(500, new { message = "Failed to send support ticket." });
            }
        }
    }

    public class SupportRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
    }
}
