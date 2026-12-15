using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace IoTendra.Api.Hubs
{
    // The web app connects here.
    [Authorize] // alarms go to signed-in users only
    public class IotHub : Hub
    {
        // Empty on purpose:
        // clients only listen; they send nothing.
        // The server pushes to them.
    }
}