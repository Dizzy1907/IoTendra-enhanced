using MediatR;
using IoTendra.Domain.Entities;

namespace IoTendra.Domain.Events
{
    // Veri eklendiğinde bu paketçik sistemde dolaşacak
    public class SensorReadingAddedEvent : INotification
    {
        public SensorReading Reading { get; }

        public SensorReadingAddedEvent(SensorReading reading)
        {
            Reading = reading;
        }
    }
}