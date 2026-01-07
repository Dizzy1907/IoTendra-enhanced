using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using System.Threading.Tasks;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SupportController : ControllerBase
    {
        private readonly IEmailService _emailService;

        public SupportController(IEmailService emailService)
        {
            _emailService = emailService;
        }

        [HttpPost]
        public async Task<IActionResult> SendSupportTicket([FromBody] SupportRequest request)
        {
            if (request == null || string.IsNullOrWhiteSpace(request.Email) || 
                string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Message))
            {
                return BadRequest(new { message = "All fields are required." });
            }

            try
            {
                await _emailService.SendSupportEmailAsync(request.Email, request.Title, request.Message);
                return Ok(new { message = "Support ticket sent successfully!" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to send support ticket.", error = ex.Message });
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
