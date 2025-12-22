// Dosya: src/IoTendra.Infrastructure/Persistence/DatabaseExtensions.cs

using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Persistence
{
    public static class DatabaseExtensions 
    {
        public static void EnsureWalMode(this ApplicationDbContext context) 
        {
            context.Database.EnsureCreated();

            var connection = context.Database.GetDbConnection();
            connection.Open();
            using (var command = connection.CreateCommand())
            {
                command.CommandText = "PRAGMA journal_mode=WAL;";
                command.ExecuteNonQuery();
            }
        }

        public static async Task InitializeHealthCheckRulesAsync(this ApplicationDbContext context)
        {
            await SeedHealthCheckRules.SeedAsync(context);
        }
    }
}