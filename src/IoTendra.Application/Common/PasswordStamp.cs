using System.Security.Cryptography;
using System.Text;

namespace IoTendra.Application.Common
{
    // Goes into each token (claim "pwd"), so a new password ends every sign-in made with the old one.
    public static class PasswordStamp
    {
        public const string Claim = "pwd";
        public static string Of(string? passwordHash) =>
            Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(passwordHash ?? "")))[..16];
    }
}
