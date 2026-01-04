using System;
using System.Threading.Tasks;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    public interface ITenantService
    {
        Guid? TenantId { get; }
        // We might want the full tenant object available
        // But typically we resolve ID first. 
        // We can expose a method or property to get details if needed.
    }
}
