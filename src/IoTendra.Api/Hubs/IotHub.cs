using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace IoTendra.Api.Hubs
{
    // Frontend buraya bağlanacak
    [Authorize] // alarms go to signed-in users only
    public class IotHub : Hub
    {
        // Şimdilik boş kalabilir.
        // Frontend sadece dinleyici (Listener) olacak, bize veri göndermeyecek.
        // Biz Backend'den Frontend'e "Push" yapacağız.
    }
}