using System.Net;
using System.Text.Json;

namespace IoTendra.Api.Middleware
{
    public class GlobalExceptionMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<GlobalExceptionMiddleware> _logger;
        private readonly IHostEnvironment _env;

        public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger, IHostEnvironment env)
        {
            _next = next;
            _logger = logger;
            _env = env;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            try
            {
                await _next(context);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Beklenmeyen bir hata oluştu: {Message}", ex.Message);
                
                // Additional console logging for immediate visibility
                Console.WriteLine($"[GLOBAL EXCEPTION] ==================");
                Console.WriteLine($"[GLOBAL EXCEPTION] Path: {context.Request.Method} {context.Request.Path}");
                Console.WriteLine($"[GLOBAL EXCEPTION] Type: {ex.GetType().FullName}");
                Console.WriteLine($"[GLOBAL EXCEPTION] Message: {ex.Message}");
                Console.WriteLine($"[GLOBAL EXCEPTION] Stack Trace:");
                Console.WriteLine(ex.StackTrace);
                
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[GLOBAL EXCEPTION] Inner Exception: {ex.InnerException.Message}");
                    Console.WriteLine($"[GLOBAL EXCEPTION] Inner Stack Trace:");
                    Console.WriteLine(ex.InnerException.StackTrace);
                }
                Console.WriteLine($"[GLOBAL EXCEPTION] ==================");
                
                await HandleExceptionAsync(context, ex);
            }
        }

        private Task HandleExceptionAsync(HttpContext context, Exception exception)
        {
            context.Response.ContentType = "application/json";
            context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;

            var response = new
            {
                statusCode = context.Response.StatusCode,
                message = "Bir hata oluştu. Lütfen daha sonra tekrar deneyiniz.",
                detail = _env.IsDevelopment() ? exception.Message : "An unexpected error occurred."
            };

            return context.Response.WriteAsync(JsonSerializer.Serialize(response));
        }
    }
}
