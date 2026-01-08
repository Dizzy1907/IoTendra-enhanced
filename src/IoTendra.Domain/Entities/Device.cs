// Dosya: src/IoTendra.Domain/Entities/Device.cs

using IoTendra.Domain.Common;

namespace IoTendra.Domain.Entities
{
    public class Device : BaseEntity
    {
        public string Name { get; private set; }
        public string SerialNumber { get; private set; } // Unique Inventory ID
        public string MqttTopic { get; private set; }
        public DeviceType Type { get; private set; }
        public string DeviceType => Type.ToString();
        public string? SensorType { get; private set; } // Motion, Heat, Humidity, Light, Smoke
        public string? Room { get; private set; }
        public bool IsActive { get; private set; }
        
        // Ownership & Location
        public Guid? TenantId { get; private set; }
        public virtual Tenant? Tenant { get; private set; }

        public Guid? SubAccountId { get; private set; }
        public virtual SubAccount? SubAccount { get; private set; }

        // Cihazın son görüldüğü zaman (Health check için kritik)
        public DateTime? LastSeen { get; private set; }

        public Device(string name, string serialNumber, string mqttTopic, DeviceType type, string? room = null, string? sensorType = null)
        {
            if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Cihaz adı boş olamaz.");
            if (string.IsNullOrWhiteSpace(serialNumber)) throw new ArgumentException("Seri numarası boş olamaz.");

            Name = name;
            SerialNumber = serialNumber;
            MqttTopic = mqttTopic;
            Type = type;
            Room = room;
            SensorType = sensorType;
            IsActive = true;
        }

        public void Claim(Guid tenantId)
        {
            if (TenantId != null) throw new InvalidOperationException("Device is already claimed.");
            TenantId = tenantId;
        }

        public void AssignToSubAccount(Guid subAccountId)
        {
            if (TenantId == null) throw new InvalidOperationException("Device must be claimed by a tenant first.");
            SubAccountId = subAccountId;
        }

        public void Unassign()
        {
            SubAccountId = null;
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

        public void SetRoom(string? room)
        {
            Room = room;
        }

        public void Rename(string newName)
        {
            if (string.IsNullOrWhiteSpace(newName)) throw new ArgumentException("Device name cannot be empty.");
            Name = newName;
        }

        public void UpdateSensorType(string? sensorType)
        {
            SensorType = sensorType;
        }
    }

    public enum DeviceType
    {
        Sensor,   // Veri üreten (Sıcaklık, Nem)
        Actuator  // Komut alan (Röle, Lamba)
    }
}