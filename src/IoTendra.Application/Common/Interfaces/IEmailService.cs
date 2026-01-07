using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface IEmailService
    {
        Task SendActivationCodeAsync(string email, string userName, string activationCode);
        Task SendSupportEmailAsync(string userEmail, string title, string message);
    }
}