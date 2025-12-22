using Microsoft.AspNetCore.SignalR;

namespace IoTendra.Api.Hubs
{
    // Frontend buraya bağlanacak
    public class IotHub : Hub
    {
        // Şimdilik boş kalabilir.
        // Frontend sadece dinleyici (Listener) olacak, bize veri göndermeyecek.
        // Biz Backend'den Frontend'e "Push" yapacağız.
    }
}