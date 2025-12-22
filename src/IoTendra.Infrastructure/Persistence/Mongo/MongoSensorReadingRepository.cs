using Microsoft.Extensions.Options;
using MongoDB.Driver;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence.Mongo.Documents;

namespace IoTendra.Infrastructure.Persistence.Mongo
{
    /// <summary>
    /// MongoDB implementation of the sensor reading repository.
    /// Optimized for high-frequency time-series data with 3-second intervals.
    /// </summary>
    public class MongoSensorReadingRepository : ISensorReadingRepository
    {
        private readonly IMongoCollection<SensorReadingDocument> _collection;
        private const string CollectionName = "sensor_readings";

        public MongoSensorReadingRepository(IMongoClient mongoClient, IOptions<MongoDbSettings> settings)
        {
            var database = mongoClient.GetDatabase(settings.Value.DatabaseName);
            _collection = database.GetCollection<SensorReadingDocument>(CollectionName);
            
            // Ensure indexes for optimal query performance
            EnsureIndexesAsync().GetAwaiter().GetResult();
        }

        private async Task EnsureIndexesAsync()
        {
            // Index on timestamp for time-range queries (descending for recent-first queries)
            var timestampIndex = new CreateIndexModel<SensorReadingDocument>(
                Builders<SensorReadingDocument>.IndexKeys.Descending(x => x.Timestamp),
                new CreateIndexOptions { Name = "idx_timestamp" });
            
            // Compound index for device + timestamp queries
            var deviceTimestampIndex = new CreateIndexModel<SensorReadingDocument>(
                Builders<SensorReadingDocument>.IndexKeys
                    .Ascending(x => x.DeviceId)
                    .Descending(x => x.Timestamp),
                new CreateIndexOptions { Name = "idx_device_timestamp" });
            
            // Index on deviceId for device-specific queries
            var deviceIndex = new CreateIndexModel<SensorReadingDocument>(
                Builders<SensorReadingDocument>.IndexKeys.Ascending(x => x.DeviceId),
                new CreateIndexOptions { Name = "idx_device" });

            await _collection.Indexes.CreateManyAsync(new[] { timestampIndex, deviceTimestampIndex, deviceIndex });
        }

        public async Task InsertAsync(SensorReading reading, CancellationToken cancellationToken = default)
        {
            var document = SensorReadingDocument.FromEntity(reading);
            await _collection.InsertOneAsync(document, cancellationToken: cancellationToken);
        }

        public async Task InsertManyAsync(IEnumerable<SensorReading> readings, CancellationToken cancellationToken = default)
        {
            var documents = readings.Select(SensorReadingDocument.FromEntity).ToList();
            if (documents.Any())
            {
                await _collection.InsertManyAsync(documents, cancellationToken: cancellationToken);
            }
        }

        public async Task<IEnumerable<SensorReading>> GetByDeviceAsync(Guid deviceId, int limit = 100, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Eq(x => x.DeviceId, deviceId);
            var sort = Builders<SensorReadingDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken);
            
            return documents.Select(d => d.ToEntity());
        }

        public async Task<IEnumerable<SensorReading>> GetByTimeRangeAsync(DateTime from, DateTime to, int limit = 1000, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.And(
                Builders<SensorReadingDocument>.Filter.Gte(x => x.Timestamp, from),
                Builders<SensorReadingDocument>.Filter.Lte(x => x.Timestamp, to));
            var sort = Builders<SensorReadingDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken);
            
            return documents.Select(d => d.ToEntity());
        }

        public async Task<IEnumerable<SensorReading>> GetByDeviceAndTimeRangeAsync(Guid deviceId, DateTime from, DateTime to, int limit = 1000, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.And(
                Builders<SensorReadingDocument>.Filter.Eq(x => x.DeviceId, deviceId),
                Builders<SensorReadingDocument>.Filter.Gte(x => x.Timestamp, from),
                Builders<SensorReadingDocument>.Filter.Lte(x => x.Timestamp, to));
            var sort = Builders<SensorReadingDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken);
            
            return documents.Select(d => d.ToEntity());
        }

        public async Task<SensorReading?> GetLatestByDeviceAsync(Guid deviceId, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Eq(x => x.DeviceId, deviceId);
            var sort = Builders<SensorReadingDocument>.Sort.Descending(x => x.Timestamp);
            
            var document = await _collection
                .Find(filter)
                .Sort(sort)
                .Limit(1)
                .FirstOrDefaultAsync(cancellationToken);
            
            return document?.ToEntity();
        }

        public async Task<long> CountByDeviceAsync(Guid deviceId, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Eq(x => x.DeviceId, deviceId);
            return await _collection.CountDocumentsAsync(filter, cancellationToken: cancellationToken);
        }

        public async Task<long> DeleteOlderThanAsync(DateTime olderThan, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Lt(x => x.Timestamp, olderThan);
            var result = await _collection.DeleteManyAsync(filter, cancellationToken);
            return result.DeletedCount;
        }
    }
}
