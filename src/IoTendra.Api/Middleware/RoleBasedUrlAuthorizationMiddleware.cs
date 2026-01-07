using IoTendra.Application.Common.Interfaces;
using System.Security.Claims;

namespace IoTendra.Api.Middleware
{
    public class RoleBasedUrlAuthorizationMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly IServiceScopeFactory _serviceScopeFactory;

        public RoleBasedUrlAuthorizationMiddleware(RequestDelegate next, IServiceScopeFactory serviceScopeFactory)
        {
            _next = next;
            _serviceScopeFactory = serviceScopeFactory;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            // Skip authorization for certain paths
            var path = context.Request.Path.Value?.ToLower();
            if (ShouldSkipAuthorization(path))
            {
                await _next(context);
                return;
            }

            // Check if user is authenticated
            if (!context.User.Identity?.IsAuthenticated == true)
            {
                await _next(context);
                return;
            }

            var userIdClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (!Guid.TryParse(userIdClaim, out var userId))
            {
                context.Response.StatusCode = 401;
                await context.Response.WriteAsync("Invalid user ID");
                return;
            }

            using var scope = _serviceScopeFactory.CreateScope();
            var authorizationService = scope.ServiceProvider.GetRequiredService<IAuthorizationService>();

            // Check URL access permission
            if (!await authorizationService.CanAccessUrlAsync(userId, path ?? ""))
            {
                // Redirect to appropriate dashboard based on user role
                var userUrlPrefix = await authorizationService.GetUserUrlPrefixAsync(userId);
                
                if (context.Request.Headers.Accept.ToString().Contains("application/json"))
                {
                    // API request - return 403
                    context.Response.StatusCode = 403;
                    await context.Response.WriteAsync($"Access denied. You should access /{userUrlPrefix} endpoints.");
                    return;
                }
                else
                {
                    // Web request - redirect to user's dashboard
                    context.Response.Redirect($"/{userUrlPrefix}");
                    return;
                }
            }

            await _next(context);
        }

        private static bool ShouldSkipAuthorization(string? path)
        {
            if (string.IsNullOrEmpty(path)) return false;

            var skipPaths = new[]
            {
                "/api/auth",
                "/api/health",
                "/api/support",
                "/swagger",
                "/hubs",
                "/login",
                "/register",
                "/",
                "/favicon.ico"
            };

            return skipPaths.Any(skipPath => path.StartsWith(skipPath));
        }
    }

    public static class RoleBasedUrlAuthorizationMiddlewareExtensions
    {
        public static IApplicationBuilder UseRoleBasedUrlAuthorization(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<RoleBasedUrlAuthorizationMiddleware>();
        }
    }
}