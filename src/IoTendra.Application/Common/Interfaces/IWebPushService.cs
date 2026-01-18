using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface IWebPushService
    {
        Task SendNotificationAsync(Guid userId, string title, string message, string type);
        Task SendNotificationToAllAsync(string title, string message, string type);
    }
}
