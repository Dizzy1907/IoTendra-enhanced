using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace IoTendra.Tests.Application
{
    public class MigrationsTests
    {
        [Fact]
        public void Migrations_build_a_new_database_that_matches_the_model()
        {
            var file = Path.Combine(Path.GetTempPath(), $"mig-{Guid.NewGuid():N}.db");
            try
            {
                var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite($"Data Source={file}").Options;
                using var db = new ApplicationDbContext(options);
                db.Database.Migrate();
                // The model must have no change waiting: otherwise a column is missing from new databases.
                Assert.False(db.Database.HasPendingModelChanges());
                Assert.Empty(db.Users.ToList());
                Assert.Empty(db.Devices.ToList());
            }
            finally { Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools(); if (File.Exists(file)) File.Delete(file); }
        }
    }
}
