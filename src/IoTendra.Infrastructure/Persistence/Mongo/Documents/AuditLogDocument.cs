using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace IoTendra.Infrastructure.Persistence.Mongo.Documents
{
    /// <summary>
    /// MongoDB document model for audit logs.
    /// Optimized for high-volume append-only logging.
    /// </summary>
    public class AuditLogDocument
    {
        [BsonId]
        public ObjectId Id { get; set; }
        
        [BsonElement("username")]
        public string Username { get; set; } = string.Empty;
        
        [BsonElement("actorUsername")]
        public string? ActorUsername { get; set; }
        
        [BsonElement("eventType")]
        public string EventType { get; set; } = string.Empty;
        
        [BsonElement("timestamp")]
        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime Timestamp { get; set; }
        
        [BsonElement("details")]
        public string? Details { get; set; }
        
        /// <summary>
        /// Creates a document from a domain entity.
        /// </summary>
        public static AuditLogDocument FromEntity(IoTendra.Domain.Entities.AuditLog auditLog)
        {
            return new AuditLogDocument
            {
                Username = auditLog.Username,
                ActorUsername = auditLog.ActorUsername,
                EventType = auditLog.EventType,
                Timestamp = auditLog.Timestamp,
                Details = auditLog.Details
            };
        }
        
        /// <summary>
        /// Converts to domain entity.
        /// </summary>
        public IoTendra.Domain.Entities.AuditLog ToEntity()
        {
            return new IoTendra.Domain.Entities.AuditLog(Username, EventType, ActorUsername, Details)
            {
                Timestamp = this.Timestamp // Preserve the actual timestamp from database
            };
        }
    }
}
