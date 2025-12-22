using System.Security.Cryptography;
using System.Text;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Persistence
{
    public static class DatabaseSeeder
    {
        public static async Task SeedAdminUserAsync(ApplicationDbContext context)
        {
            Console.WriteLine("--- SEEDING ADMIN USER ---");
            var adminUser = await context.Users.FirstOrDefaultAsync(u => u.UserName == "admin");
            if (adminUser == null)
            {
                var passwordHash = HashPassword("123456");
                adminUser = new User("admin", "admin@iotendra.com", UserRole.Admin);
                adminUser.SetPassword(passwordHash);
                context.Users.Add(adminUser);
            }
            else
            {
                // Ensure password is always 123456
                var passwordHash = HashPassword("123456");
                adminUser.SetPassword(passwordHash);
            }
            
            await context.SaveChangesAsync();
        }

        private static string HashPassword(string password)
        {
            using var sha = SHA256.Create();
            var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(password));
            return Convert.ToBase64String(bytes);
        }
    }
}
