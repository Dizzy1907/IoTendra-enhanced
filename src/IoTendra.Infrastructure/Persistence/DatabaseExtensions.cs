// Dosya: src/IoTendra.Infrastructure/Persistence/DatabaseExtensions.cs

using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Persistence
{
    public static class DatabaseExtensions 
    {
        public static async Task InitializeHealthCheckRulesAsync(this ApplicationDbContext context)
        {
            await SeedHealthCheckRules.SeedAsync(context);
        }
    }
}