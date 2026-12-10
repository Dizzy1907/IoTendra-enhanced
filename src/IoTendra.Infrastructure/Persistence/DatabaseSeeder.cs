using System.Security.Cryptography;
using System.Text;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Infrastructure.Persistence
{
    public static class DatabaseSeeder
    {
        public static async Task SeedSystemRolesAsync(ApplicationDbContext context)
        {
            var systemRoles = new List<Role>
            {
                new Role("Admin", RoleType.Admin, "admin", "Full system access", true),
                new Role("Adult", RoleType.Adult, "adult", "Full control over devices and rooms", true),
                new Role("Child", RoleType.Child, "child", "Limited access to devices", true)
            };

            foreach (var role in systemRoles)
            {
                if (!await context.Roles.AnyAsync(r => r.Type == role.Type))
                {
                    context.Roles.Add(role);
                }
            }

            await context.SaveChangesAsync();
        }

        /// <summary>Makes the first admin. Once any admin exists nothing is touched: never promote a person by name.</summary>
        public static async Task SeedAdminUserAsync(ApplicationDbContext context, string? initialPassword)
        {
            await SeedSystemRolesAsync(context);
            if (await context.Users.AnyAsync(u => u.UserRole.Type == RoleType.Admin)) return;

            var rules = new IoTendra.Infrastructure.Services.PasswordValidator();
            if (!rules.IsStrong(initialPassword!))
                throw new InvalidOperationException("SECURITY ERROR: set Admin:InitialPassword (environment variable Admin__InitialPassword) " +
                    "to create the first admin account. " + rules.GetRequirementsMessage());

            var role = await context.Roles.FirstAsync(r => r.Type == RoleType.Admin);
            var admin = new User("admin", "admin@iotendra.com", role.Id);
            admin.SetPassword(HashPassword(initialPassword!));
            context.Users.Add(admin);
            await context.SaveChangesAsync();
        }

        private static string HashPassword(string password)
        {
            return BCrypt.Net.BCrypt.HashPassword(password);
        }
    }
}
