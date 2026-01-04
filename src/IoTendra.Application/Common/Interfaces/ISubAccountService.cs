using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    public interface ISubAccountService
    {
        Task<SubAccount> CreateSubAccountAsync(string name, string? description);
        Task<List<SubAccount>> GetSubAccountsAsync();
        Task<SubAccount?> GetSubAccountAsync(Guid id);
        Task<bool> UpdateSubAccountAsync(Guid id, string name, string? description);
        Task<bool> DeleteSubAccountAsync(Guid id);
    }
}
