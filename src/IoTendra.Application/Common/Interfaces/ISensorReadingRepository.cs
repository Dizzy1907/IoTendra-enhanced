using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Repository interface for high-frequency sensor reading operations.
    /// Implemented with MongoDB for optimal time-series performance.
    /// </summary>
    public interface ISensorReadingRepository
    {
        /// <summary>
        /// Inserts a new sensor reading.
        /// </summary>
        Task InsertAsync(SensorReading reading, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Inserts multiple sensor readings in batch.
        /// </summary>
        Task InsertManyAsync(IEnumerable<SensorReading> readings, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets readings for a specific device.
        /// </summary>
        Task<IEnumerable<SensorReading>> GetByDeviceAsync(Guid deviceId, int limit = 100, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets readings within a time range.
        /// </summary>
        Task<IEnumerable<SensorReading>> GetByTimeRangeAsync(DateTime from, DateTime to, int limit = 1000, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets readings for a device within a time range.
        /// </summary>
        Task<IEnumerable<SensorReading>> GetByDeviceAndTimeRangeAsync(Guid deviceId, DateTime from, DateTime to, int limit = 1000, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Gets the latest reading for a specific device.
        /// </summary>
        Task<SensorReading?> GetLatestByDeviceAsync(Guid deviceId, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Counts readings for a device (useful for statistics).
        /// </summary>
        Task<long> CountByDeviceAsync(Guid deviceId, CancellationToken cancellationToken = default);
        
        /// <summary>
        /// Deletes readings older than the specified date (for data cleanup).
        /// </summary>
        Task<long> DeleteOlderThanAsync(DateTime olderThan, CancellationToken cancellationToken = default);

        /// <summary>Makes "latest reading of a device" fast however many readings there are.</summary>
        Task EnsureIndexesAsync(CancellationToken cancellationToken = default);
    }
}
