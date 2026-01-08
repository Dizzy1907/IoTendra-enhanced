
using System.Threading.Tasks;

namespace IoTendra.Application.Common.Interfaces
{
    public interface ISmartSceneExecutor
    {
        Task EvaluateSensorReadingAsync(string deviceName, double value, string unit);
        Task ExecuteScheduledScenesAsync(System.DateTime currentTime);
    }
}
