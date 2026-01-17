using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface ISmsService
    {
        Task SendAlarmSmsAsync(string phoneNumber, string message);
    }
}
