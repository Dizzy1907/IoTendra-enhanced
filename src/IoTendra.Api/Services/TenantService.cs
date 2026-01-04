using System;
using System.Security.Claims;
using IoTendra.Application.Common.Interfaces;
using Microsoft.AspNetCore.Http;

namespace IoTendra.Api.Services
{
    public class TenantService : ITenantService
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public TenantService(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        public Guid? TenantId
        {
            get
            {
                var context = _httpContextAccessor.HttpContext;
                if (context?.User?.Identity?.IsAuthenticated == true)
                {
                    // 1. Try to get from Claim
                    var tenantIdClaim = context.User.FindFirst("TenantId");
                    if (tenantIdClaim != null && Guid.TryParse(tenantIdClaim.Value, out var tenantId))
                    {
                        return tenantId;
                    }

                    // 2. Fallback: If logic requires getting it from DB via UserId, we'd need a DbContext here.
                    // But usually we put TenantId in the JWT token.
                }

                // Default/Fallback or Throw?
                // For now, return Empty or a System Root ID if strictly needed, 
                // but ideally we should throw if context is required.
                // Returning Empty will allow Query Filters to return nothing (safe).
                // Returning null allows null-coalescing operators to work and throw if required.
                return null;
            }
        }
    }
}
