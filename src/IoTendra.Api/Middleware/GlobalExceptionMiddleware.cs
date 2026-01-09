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
                // SECURITY: Only use ILogger - never expose stack traces to console
                _logger.LogError(ex, "Unhandled exception occurred");
                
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
