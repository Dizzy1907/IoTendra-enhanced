using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Interface Segregation: Separate interfaces for each email concern.
    /// Clients depend only on the interfaces they need.
    /// </summary>

    public interface IActivationEmailService
    {
        Task SendActivationCodeAsync(string email, string userName, string activationCode);
    }

    public interface ISupportEmailService
    {
        Task SendSupportEmailAsync(string userEmail, string title, string message);
    }

    public interface IAlarmEmailService
    {
        Task SendAlarmEmailAsync(string email, string ruleName, string message, double value);
    }

    /// <summary>
    /// Composite interface for backward compatibility.
    /// Services that need all email capabilities can use this.
    /// </summary>
    public interface IEmailService : IActivationEmailService, ISupportEmailService, IAlarmEmailService
    {
    }
}