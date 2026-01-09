using MediatR;
using Microsoft.Extensions.Logging;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Common.Behaviors
{
    /// <summary>
    /// MediatR pipeline behavior that handles exceptions and provides logging
    /// </summary>
    public class ExceptionHandlingBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
        where TRequest : IRequest<TResponse>
    {
        private readonly ILogger<ExceptionHandlingBehavior<TRequest, TResponse>> _logger;

        public ExceptionHandlingBehavior(ILogger<ExceptionHandlingBehavior<TRequest, TResponse>> logger)
        {
            _logger = logger;
        }

        public async Task<TResponse> Handle(
            TRequest request,
            RequestHandlerDelegate<TResponse> next,
            CancellationToken cancellationToken)
        {
            try
            {
                return await next();
            }
            catch (UnauthorizedAccessException ex)
            {
                _logger.LogWarning(ex, "Unauthorized access attempt for {RequestType}: {Message}",
                    typeof(TRequest).Name, ex.Message);
                throw; // Re-throw to be handled by global exception middleware
            }
            catch (ArgumentException ex)
            {
                _logger.LogWarning(ex, "Invalid argument for {RequestType}: {Message}",
                    typeof(TRequest).Name, ex.Message);
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unhandled exception for {RequestType}: {Message}",
                    typeof(TRequest).Name, ex.Message);
                throw;
            }
        }
    }
}
