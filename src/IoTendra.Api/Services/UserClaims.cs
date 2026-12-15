using System.Security.Claims;

namespace IoTendra.Api.Services
{
    public static class UserClaims
    {
        /// <summary>The signed-in person's ID from the token (see JwtService); Empty when there is none.</summary>
        public static Guid UserId(this ClaimsPrincipal user) =>
            Guid.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : Guid.Empty;
    }
}
