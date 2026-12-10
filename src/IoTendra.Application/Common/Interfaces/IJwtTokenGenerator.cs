namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// JWT token generator interface.
    /// Implementations should create secure, signed JWT tokens.
    /// </summary>
    public interface IJwtTokenGenerator
    {
        string GenerateToken(string userId, string email, string userName, string role, string passwordStamp, long? signedInAt = null);
    }
}
