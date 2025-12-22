// Dosya: src/IoTendra.Domain/Entities/Device.cs

using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class Device : BaseEntity
    {
        public string Name { get; private set; }
        public string MqttTopic { get; private set; }
        public DeviceType Type { get; private set; }
        public bool IsActive { get; private set; }
        
        // Cihazın son görüldüğü zaman (Health check için kritik)
        public DateTime? LastSeen { get; private set; }

        public Device(string name, string mqttTopic, DeviceType type)
        {
            // Basit doğrulama kuralı
            if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Cihaz adı boş olamaz.");
            
            Name = name;
            MqttTopic = mqttTopic;
            Type = type;
            IsActive = true;
        }

        public void UpdateLastSeen()
        {
            LastSeen = DateTime.UtcNow;
            IsActive = true;
        }

        public void Deactivate()
        {
            IsActive = false;
        }
    }

    public enum DeviceType
    {
        Sensor,   // Veri üreten (Sıcaklık, Nem)
        Actuator  // Komut alan (Röle, Lamba)
    }
}