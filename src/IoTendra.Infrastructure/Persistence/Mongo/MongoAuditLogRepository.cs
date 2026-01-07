using Microsoft.Extensions.Options;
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
                Console.WriteLine($"[Audit Log Failure] Failed to log event: {auditLog.EventType}");
            }
        }

        public async Task<IEnumerable<AuditLog>> GetByUsernameAsync(string username, int limit = 100, CancellationToken cancellationToken = default)
        {
            var filter = Builders<AuditLogDocument>.Filter.Eq(x => x.Username, username);
            var sort = Builders<AuditLogDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken);
            
            return documents.Select(d => d.ToEntity());
        }

        public async Task<IEnumerable<AuditLog>> GetByEventTypeAsync(string eventType, int limit = 100, CancellationToken cancellationToken = default)
        {
            var filter = Builders<AuditLogDocument>.Filter.Eq(x => x.EventType, eventType);
            var sort = Builders<AuditLogDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken);
            
            return documents.Select(d => d.ToEntity());
        }

        public async Task<IEnumerable<AuditLog>> GetByTimeRangeAsync(DateTime from, DateTime to, int limit = 1000, CancellationToken cancellationToken = default)
        {
            var filter = Builders<AuditLogDocument>.Filter.And(
                Builders<AuditLogDocument>.Filter.Gte(x => x.Timestamp, from),
                Builders<AuditLogDocument>.Filter.Lte(x => x.Timestamp, to));
            var sort = Builders<AuditLogDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken);
            
            return documents.Select(d => d.ToEntity());
        }

        public async Task<IEnumerable<AuditLog>> GetRecentAsync(int limit = 50, CancellationToken cancellationToken = default)
        {
            var sort = Builders<AuditLogDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(Builders<AuditLogDocument>.Filter.Empty)
                .Sort(sort)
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
