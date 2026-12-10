using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using MongoDB.Bson;
using MongoDB.Driver;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence.Mongo.Documents;

namespace IoTendra.Infrastructure.Persistence.Mongo
{
    /// <summary>
    /// MongoDB implementation of the audit log repository.
    /// Optimized for high-volume append-only logging.
    /// </summary>
    public class MongoAuditLogRepository : IAuditLogRepository
    {
        private readonly IMongoCollection<AuditLogDocument> _collection;
        private const string CollectionName = "audit_logs";

        public MongoAuditLogRepository(IMongoClient mongoClient, IOptions<MongoDbSettings> settings)
        {
            var database = mongoClient.GetDatabase(settings.Value.DatabaseName);
            _collection = database.GetCollection<AuditLogDocument>(CollectionName);
            
            // Initialization is best efforts - don't block startup
            _ = InitAsync();
        }

        private async Task InitAsync()
        {
            try 
            {
                await EnsureIndexesAsync();
            }
            catch 
            {
                // Log error or ignore if DB is down. 
                // We don't want to crash the app constructor.
            }
        }

        private async Task EnsureIndexesAsync()
        {
            // Index on timestamp for time-range queries
            var timestampIndex = new CreateIndexModel<AuditLogDocument>(
                Builders<AuditLogDocument>.IndexKeys.Descending(x => x.Timestamp),
                new CreateIndexOptions { Name = "idx_timestamp" });
            
            // Index on username for user-specific queries
            var usernameIndex = new CreateIndexModel<AuditLogDocument>(
                Builders<AuditLogDocument>.IndexKeys.Ascending(x => x.Username),
                new CreateIndexOptions { Name = "idx_username" });
            
            // Index on eventType for event filtering
            var eventTypeIndex = new CreateIndexModel<AuditLogDocument>(
                Builders<AuditLogDocument>.IndexKeys.Ascending(x => x.EventType),
                new CreateIndexOptions { Name = "idx_eventtype" });

            await _collection.Indexes.CreateManyAsync(new[] { timestampIndex, usernameIndex, eventTypeIndex });
        }

        public async Task InsertAsync(AuditLog auditLog, CancellationToken cancellationToken = default)
        {
            try 
            {
                var document = AuditLogDocument.FromEntity(auditLog);
                await _collection.InsertOneAsync(document, cancellationToken: cancellationToken);
            }
            catch (Exception)
            {
                // Fallback: If audit log fails, do NOT break the business transaction (e.g. Login)
                // In production, we might write to a fallback file or logger.
            }
        }

        public async Task<IEnumerable<AuditLog>> FindAsync(string? eventType = null, string? username = null, DateTime? from = null, DateTime? to = null, int limit = 100, CancellationToken cancellationToken = default)
        {
            var by = Builders<AuditLogDocument>.Filter;
            var filter = by.Empty;
            if (!string.IsNullOrEmpty(eventType)) filter &= by.Eq(x => x.EventType, eventType);
            if (!string.IsNullOrEmpty(username)) filter &= by.Regex(x => x.Username, new BsonRegularExpression(Regex.Escape(username), "i"));
            if (from.HasValue) filter &= by.Gte(x => x.Timestamp, from.Value);
            if (to.HasValue) filter &= by.Lte(x => x.Timestamp, to.Value);

            var documents = await _collection
                .Find(filter)
                .SortByDescending(x => x.Timestamp)
                .Limit(limit)
                .ToListAsync(cancellationToken);

            return documents.Select(d => d.ToEntity());
        }

        public async Task<long> DeleteOlderThanAsync(DateTime olderThan, CancellationToken cancellationToken = default)
        {
            var filter = Builders<AuditLogDocument>.Filter.Lt(x => x.Timestamp, olderThan);
            var result = await _collection.DeleteManyAsync(filter, cancellationToken);
            return result.DeletedCount;
        }
    }
}
