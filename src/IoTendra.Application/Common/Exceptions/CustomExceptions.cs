namespace IoTendra.Application.Common.Exceptions
{
    /// <summary>
    /// Exception thrown when authentication fails.
    /// HTTP Status Code: 401 Unauthorized
    /// </summary>
    public class UnauthorizedException : Exception
    {
        public UnauthorizedException(string message) : base(message)
        {
        }

        public UnauthorizedException(string message, Exception innerException) 
            : base(message, innerException)
        {
        }
    }

    /// <summary>
    /// Exception thrown when rate limit is exceeded.
    /// HTTP Status Code: 429 Too Many Requests
    /// </summary>
    public class TooManyRequestsException : Exception
    {
        public TooManyRequestsException(string message) : base(message)
        {
        }
    }

    /// <summary>
    /// Exception thrown when a resource is not found.
    /// HTTP Status Code: 404 Not Found
    /// </summary>
    public class NotFoundException : Exception
    {
        public NotFoundException(string message) : base(message)
        {
        }
    }

    /// <summary>
    /// Exception thrown when validation fails.
    /// HTTP Status Code: 400 Bad Request
    /// </summary>
    public class ValidationException : Exception
    {
        public ValidationException(string message) : base(message)
        {
        }

        public ValidationException(string message, IDictionary<string, string[]> errors) 
            : base(message)
        {
            Errors = errors;
        }

        public IDictionary<string, string[]>? Errors { get; }
    }
}
