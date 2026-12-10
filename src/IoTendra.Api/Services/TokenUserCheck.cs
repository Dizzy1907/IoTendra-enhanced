using System.Security.Claims;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Services
{
    public static class TokenUserCheck
    {
        /// <summary>
        /// A token outlives a change to the person: they may be disabled, removed or given another role meanwhile.
        /// One indexed lookup per request.
        /// </summary>
        public static async Task<bool> StillValidAsync(IApplicationDbContext db, ClaimsPrincipal token, CancellationToken cancellationToken = default)
        {
            if (!Guid.TryParse(token.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return false;
            var user = await db.Users.Include(u => u.UserRole).FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
            return user is { State: UserState.Active, UserRole: not null } && user.UserRole.Type.ToString() == token.FindFirstValue(ClaimTypes.Role)
                && IoTendra.Application.Common.PasswordStamp.Of(user.PasswordHash) == token.FindFirstValue(IoTendra.Application.Common.PasswordStamp.Claim);
        }
    }
}
