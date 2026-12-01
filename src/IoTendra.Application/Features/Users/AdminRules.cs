using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Users
{
    internal static class AdminRules
    {
        /// <summary>Is this the only Admin who can sign in? An Admin who has not activated yet does not count.</summary>
        public static async Task<bool> IsLastActiveAdmin(IApplicationDbContext context, User user, CancellationToken cancellationToken)
        {
            var isActiveAdmin = user.State == UserState.Active
                && await context.Roles.AnyAsync(r => r.Id == user.RoleId && r.Type == RoleType.Admin, cancellationToken);
            return isActiveAdmin && !await context.Users.AnyAsync(
                u => u.Id != user.Id && u.State == UserState.Active && u.UserRole.Type == RoleType.Admin, cancellationToken);
        }
    }
}
