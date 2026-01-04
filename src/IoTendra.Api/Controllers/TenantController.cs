using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Api.Services;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")] // Only System Admins can create tenants
    public class TenantController : ControllerBase
    {
        private readonly TenantManagementService _tenantService;

        public TenantController(TenantManagementService tenantService)
        {
            _tenantService = tenantService;
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateTenantRequest request)
        {
            var activationToken = await _tenantService.CreateTenantAsync(request.TenantName, request.OwnerEmail, request.AdminUsername);
            return Ok(new 
            { 
                message = "Tenant created successfully", 
                activationToken = activationToken,
                details = "Share this token with the tenant admin to activate their account."
            });
        }
    }

    public class CreateTenantRequest
    {
        public string TenantName { get; set; } = "";
        public string OwnerEmail { get; set; } = "";
        public string AdminUsername { get; set; } = "";
    }
}
