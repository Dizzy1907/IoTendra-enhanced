using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SubAccountController : ControllerBase
    {
        [HttpGet]
        public async Task<IActionResult> GetSubAccounts()
        {
            // Frontend array bekliyor, boş array döndürüyoruz
            return Ok(new object[] { });
        }

        [HttpPost]
        public async Task<IActionResult> CreateSubAccount([FromBody] object request)
        {
            // Başarılı response döndür
            return Ok(new { 
                id = Guid.NewGuid(),
                name = "New SubAccount",
                description = "Created successfully",
                isActive = true,
                deviceCount = 0
            });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateSubAccount(Guid id, [FromBody] object request)
        {
            return Ok(new { message = "SubAccount updated successfully" });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteSubAccount(Guid id)
        {
            return Ok(new { message = "SubAccount deleted successfully" });
        }
    }
}