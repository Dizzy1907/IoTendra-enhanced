namespace IoTendra.Infrastructure.Persistence.Mongo
{
    /// <summary>
    /// Configuration settings for MongoDB connection.
    /// </summary>
    public class MongoDbSettings
    {
        public const string SectionName = "MongoDB";
        
        /// <summary>
        /// MongoDB connection string (e.g., "mongodb://localhost:27017")
        /// </summary>
        public string ConnectionString { get; set; } = "mongodb://localhost:27017";
        
        /// <summary>
        /// Name of the database to use
        /// </summary>
        public string DatabaseName { get; set; } = "IoTendra";
    }
}
