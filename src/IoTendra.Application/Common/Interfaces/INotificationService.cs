namespace IoTendra.Application.Common.Interfaces
{
    public interface INotificationService
    {
        // Frontend'e "Yeni veri geldi, grafiği güncelle" demek için
        Task SendSensorUpdate(string deviceName, double value, string unit);
        
        // Frontend'e "Alarm var! Kırmızı ışığı yak" demek için
        Task SendAlarm(string ruleName, string message);
    }
}