using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Services
{
    public class SubAccountService : ISubAccountService
    {
        private readonly IApplicationDbContext _context;
        private readonly ITenantService _tenantService;

        public SubAccountService(IApplicationDbContext context, ITenantService tenantService)
        {
            _context = context;
            _tenantService = tenantService;
        }

        private Guid CurrentTenantId => _tenantService.TenantId ?? throw new UnauthorizedAccessException("Tenant context required.");

        public async Task<SubAccount> CreateSubAccountAsync(string name, string? description)
        {
            var subAccount = new SubAccount
            {
                Id = Guid.NewGuid(),
                TenantId = CurrentTenantId,
                Name = name,
                Description = description,
                CreatedAt = DateTime.UtcNow
            };

            _context.SubAccounts.Add(subAccount);
            await _context.SaveChangesAsync(CancellationToken.None);
            return subAccount;
        }

        public async Task<List<SubAccount>> GetSubAccountsAsync()
        {
            return await _context.SubAccounts
                .Where(s => s.TenantId == CurrentTenantId)
                .ToListAsync();
        }

        public async Task<SubAccount?> GetSubAccountAsync(Guid id)
        {
            return await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id && s.TenantId == CurrentTenantId);
        }

        public async Task<bool> UpdateSubAccountAsync(Guid id, string name, string? description)
        {
            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id && s.TenantId == CurrentTenantId);

            if (subAccount == null) return false;

            subAccount.Name = name;
            subAccount.Description = description;
            
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> DeleteSubAccountAsync(Guid id)
        {
            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id && s.TenantId == CurrentTenantId);

            if (subAccount == null) return false;

            _context.SubAccounts.Remove(subAccount);
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }
    }
}
