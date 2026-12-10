using System.Collections.Concurrent;
using Microsoft.Extensions.Options;
using MongoDB.Driver;
using MongoDB.Bson;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence.Mongo.Documents;

namespace IoTendra.Infrastructure.Persistence.Mongo
{
    /// <summary>
    /// MongoDB implementation of the sensor reading repository.
    /// Uses Time-Series collection for optimal high-frequency IoT data (3-second intervals).
    /// </summary>
    public class MongoSensorReadingRepository : ISensorReadingRepository
    {
        private readonly IMongoCollection<SensorReadingDocument> _collection;
        private readonly IMongoDatabase _database;
        private const string CollectionName = "sensor_readings";

        public MongoSensorReadingRepository(IMongoClient mongoClient, IOptions<MongoDbSettings> settings)
        {
            _database = mongoClient.GetDatabase(settings.Value.DatabaseName);
            
            _collection = _database.GetCollection<SensorReadingDocument>(CollectionName);
        }

        /// <summary>
        /// Creates a Time-Series collection optimized for IoT sensor data.
        /// MongoDB 5.0+ feature that provides:
        /// - Automatic bucketing of time-series data
        /// - Improved query performance for time-range queries
        /// - Reduced storage through compression
        /// - Automatic TTL-based data expiry
        /// </summary>
        private async Task EnsureTimeSeriesCollectionAsync()
        {
            // Check if collection already exists
            var collections = await _database.ListCollectionNamesAsync();
            var collectionList = await collections.ToListAsync();
            
            if (!collectionList.Contains(CollectionName))
            {
                try
                {
                    // Create Time-Series collection with optimized settings
                    var options = new CreateCollectionOptions
                    {
                        TimeSeriesOptions = new TimeSeriesOptions(
                            timeField: "timestamp",           // The field containing the timestamp
                            metaField: "deviceId",            // Field for grouping data (by device)
                            granularity: TimeSeriesGranularity.Seconds  // 3-second intervals = seconds granularity
                        ),
                        ExpireAfter = TimeSpan.FromDays(90)   // Auto-delete data older than 90 days
                    };

                    await _database.CreateCollectionAsync(CollectionName, options);
                }
                catch (MongoCommandException ex) when (ex.Code == 48)
                {
                    // Collection already exists (race condition), ignore
                }
            }
        }

        // Shared by all instances (one is made per message). Static is enough: the app has one readings database.
        // shortcut: after one timeout every sensor's readings are dropped for this long (a gap in every chart); a sensor
        // that sends once a minute could lose a reading. Shorten it if short outages become common.
        private static readonly TimeSpan DownPause = TimeSpan.FromSeconds(10);
        private static readonly ConcurrentDictionary<string, bool> Ready = new();
        private static readonly ConcurrentDictionary<string, DateTime> DownUntil = new();

        /// <summary>
        /// Everything the sensor-message path does goes through here. After a failure, calls fail at once for a while:
        /// waiting for a dead database on every message would back up the sensor and alarm queue.
        /// </summary>
        private async Task<T> GuardAsync<T>(Func<Task<T>> call)
        {
            var key = _database.DatabaseNamespace.DatabaseName;
            if (DownUntil.TryGetValue(key, out var until) && DateTime.UtcNow < until)
                throw new InvalidOperationException("The readings database is not answering.");
            try
            {
                return await call();
            }
            catch (Exception ex) when (ex is TimeoutException or MongoConnectionException)
            {
                DownUntil[key] = DateTime.UtcNow + DownPause;
                throw;
            }
        }

        /// <summary>The first write also makes the time-series collection.</summary>
        private Task WriteAsync(Func<Task> write) => GuardAsync(async () =>
        {
            var key = _database.DatabaseNamespace.DatabaseName;
            if (!Ready.ContainsKey(key))
            {
                await EnsureTimeSeriesCollectionAsync();
                Ready[key] = true;
            }
            await write();
            return true;
        });

        public Task InsertAsync(SensorReading reading, CancellationToken cancellationToken = default) =>
            WriteAsync(() => _collection.InsertOneAsync(SensorReadingDocument.FromEntity(reading), cancellationToken: cancellationToken));

        public async Task InsertManyAsync(IEnumerable<SensorReading> readings, CancellationToken cancellationToken = default)
        {
            var documents = readings.Select(SensorReadingDocument.FromEntity).ToList();
            if (documents.Any())
            {
                await WriteAsync(() => _collection.InsertManyAsync(documents, cancellationToken: cancellationToken));
            }
        }

        public async Task<IEnumerable<SensorReading>> GetByDeviceAsync(Guid deviceId, int limit = 100, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Eq(x => x.DeviceId, deviceId);
            var sort = Builders<SensorReadingDocument>.Sort.Descending(x => x.Timestamp);
            
            var documents = await GuardAsync(() => _collection
                .Find(filter)
                .Sort(sort)
                .Limit(limit)
                .ToListAsync(cancellationToken));
            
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
            
            var document = await GuardAsync(() => _collection
                .Find(filter)
                .Sort(sort)
                .Limit(1)
                .FirstOrDefaultAsync(cancellationToken));
            
            return document?.ToEntity();
        }

        public async Task<long> CountByDeviceAsync(Guid deviceId, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Eq(x => x.DeviceId, deviceId);
            return await _collection.CountDocumentsAsync(filter, cancellationToken: cancellationToken);
        }

        public async Task EnsureIndexesAsync(CancellationToken cancellationToken = default) =>
            await _collection.Indexes.CreateOneAsync(new CreateIndexModel<SensorReadingDocument>(
                Builders<SensorReadingDocument>.IndexKeys.Ascending(x => x.DeviceId).Descending(x => x.Timestamp),
                new CreateIndexOptions { Name = "idx_device_time" }), cancellationToken: cancellationToken);

        public async Task<long> DeleteOlderThanAsync(DateTime olderThan, CancellationToken cancellationToken = default)
        {
            var filter = Builders<SensorReadingDocument>.Filter.Lt(x => x.Timestamp, olderThan);
            var result = await _collection.DeleteManyAsync(filter, cancellationToken);
            return result.DeletedCount;
        }
    }
}
