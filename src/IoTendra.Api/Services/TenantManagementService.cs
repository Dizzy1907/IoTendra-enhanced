using System;
using System.Threading.Tasks;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Api.Services
{
    public class TenantManagementService
    {
        private readonly IApplicationDbContext _context;
        private readonly ISecurityService _securityService;

        public TenantManagementService(IApplicationDbContext context, ISecurityService securityService)
        {
            _context = context;
            _securityService = securityService;
        }

        public async Task<string> CreateTenantAsync(string tenantName, string ownerEmail, string adminUsername)
        {
            // 1. Create Tenant
            var tenant = new Tenant
            {
                Id = Guid.NewGuid(),
                Name = tenantName,
                OwnerContact = ownerEmail,
                MaxUsers = 10,
                MaxDevices = 50,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            _context.Tenants.Add(tenant);
            await _context.SaveChangesAsync(System.Threading.CancellationToken.None);

            // 2. Create Admin User for this Tenant (using SecurityService)
            // But SecurityService CreateUserAsync needs to return the token!
            // We will need to update SecurityService next. 
            // For now, let's assume we call CreateUserAsync and it handles the creation.
            // Wait, CreateUserAsync in SecurityService strictly creates the user. 
            // We need to capture the Activation Token. 
            // I will update SecurityService to return the Token.
            
            var token = await _securityService.CreateUserAsync(adminUsername, ownerEmail, tenant.Id, Guid.NewGuid(), "SYSTEM_INIT");
            
            return token;
        }
    }
}
