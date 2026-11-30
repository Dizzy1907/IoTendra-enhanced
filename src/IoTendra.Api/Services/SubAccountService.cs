using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Services
{
    public class SubAccountService : ISubAccountService
    {
        private readonly IApplicationDbContext _context;

        public SubAccountService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<SubAccount> CreateSubAccountAsync(string name, string? description)
        {
            var subAccount = new SubAccount
            {
                Id = Guid.NewGuid(),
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
            return await _context.SubAccounts.ToListAsync();
        }

        public async Task<SubAccount?> GetSubAccountAsync(Guid id)
        {
            return await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id);
        }

        public async Task<bool> UpdateSubAccountAsync(Guid id, string name, string? description)
        {
            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id);

            if (subAccount == null) return false;

            subAccount.Name = name;
            subAccount.Description = description;
            
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }

        public async Task<bool> DeleteSubAccountAsync(Guid id)
        {
            var subAccount = await _context.SubAccounts
                .FirstOrDefaultAsync(s => s.Id == id);

            if (subAccount == null) return false;

            _context.SubAccounts.Remove(subAccount);
            await _context.SaveChangesAsync(CancellationToken.None);
            return true;
        }
    }
}
