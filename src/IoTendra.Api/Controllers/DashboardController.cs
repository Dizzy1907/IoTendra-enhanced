using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // SECURITY: Authentication required
    public class DashboardController : ControllerBase
    {
        private readonly IMqttPublisher _mqttPublisher;

        public DashboardController(IMqttPublisher mqttPublisher)
        {
            _mqttPublisher = mqttPublisher;
        }
        /// <summary>
        /// Clears the buzzer alert on all connected physical devices
        /// </summary>
        [HttpPost("clear-buzzer")]
        [Authorize(Roles = "Admin,Adult")]
        public async Task<IActionResult> ClearBuzzer()
        {
            try
            {
                await _mqttPublisher.PublishAlertAsync(false);
                return Ok(new { success = true, message = "Buzzer alert cleared" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = ex.Message });
            }
        }
    }
}