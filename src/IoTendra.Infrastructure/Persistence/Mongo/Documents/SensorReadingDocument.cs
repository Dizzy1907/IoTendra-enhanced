using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace IoTendra.Infrastructure.Persistence.Mongo.Documents
{
    /// <summary>
    /// MongoDB document model for sensor readings.
    /// Optimized for high-frequency time-series data.
    /// </summary>
    public class SensorReadingDocument
    {
        [BsonId]
        public ObjectId Id { get; set; }
        
        [BsonElement("deviceId")]
        public Guid DeviceId { get; set; }
        
        [BsonElement("value")]
        public double Value { get; set; }
        
        [BsonElement("unit")]
        public string Unit { get; set; } = string.Empty;
        
        [BsonElement("timestamp")]
        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime Timestamp { get; set; }
        
        /// <summary>
        /// Creates a document from a domain entity.
        /// </summary>
        public static SensorReadingDocument FromEntity(IoTendra.Domain.Entities.SensorReading reading)
        {
            return new SensorReadingDocument
            {
                DeviceId = reading.DeviceId,
                Value = reading.Value,
                Unit = reading.Unit,
                Timestamp = reading.Timestamp
            };
        }
        
        /// <summary>
        /// Converts to domain entity.
        /// </summary>
        public IoTendra.Domain.Entities.SensorReading ToEntity()
        {
            return new IoTendra.Domain.Entities.SensorReading(DeviceId, Value, Unit, Timestamp);
        }
    }
}
