using System.Security.Cryptography;
using System.Text;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Infrastructure.Persistence
{
    public static class DatabaseSeeder
    {
        
        public static async Task SeedPermissionsAsync(ApplicationDbContext context)
        {
            Console.WriteLine("--- SEEDING PERMISSIONS ---");
            
            var permissions = new List<Permission>
            {
                // User Management
                new Permission("User.View", PermissionCategory.User, "View users"),
                new Permission("User.Create", PermissionCategory.User, "Create new users"),
                new Permission("User.Edit", PermissionCategory.User, "Edit user details"),
                new Permission("User.Delete", PermissionCategory.User, "Delete users"),
                new Permission("User.Manage", PermissionCategory.User, "Full user management"),

                // Role Management
                new Permission("Role.View", PermissionCategory.User, "View roles"),
                new Permission("Role.Manage", PermissionCategory.User, "Create and edit roles"),

                // Device Management
                new Permission("Device.View", PermissionCategory.Device, "View devices"),
                new Permission("Device.Control", PermissionCategory.Device, "Control devices"),
                new Permission("Device.Manage", PermissionCategory.Device, "Add/Remove devices"),
                
                // System & Reports
                new Permission("System.Manage", PermissionCategory.System, "System configuration"),
                new Permission("Report.View", PermissionCategory.Report, "View system reports"),
                
                // Room
                new Permission("Room.Manage", PermissionCategory.System, "Manage rooms")
            };

            foreach (var p in permissions)
            {
                if (!await context.Permissions.AnyAsync(x => x.Name == p.Name))
                {
                    context.Permissions.Add(p);
                    Console.WriteLine($"Seeded Permission: {p.Name}");
                }
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedAdminUserAsync(ApplicationDbContext context)
        {
            Console.WriteLine("--- SEEDING SYSTEM TENANT & ADMIN ---");

            // 1. Ensure System Tenant Exists
            var systemTenant = await context.Tenants.FirstOrDefaultAsync(t => t.Name == "System Owner");
            if (systemTenant == null)
            {
                systemTenant = new Tenant 
                { 
                    Name = "System Owner", 
                    OwnerContact = "admin@iotendra.com", 
                    MaxUsers = 100, 
                    MaxDevices = 100 
                };
                context.Tenants.Add(systemTenant);
                await context.SaveChangesAsync(); // Save to get Id
            }

            // 2. Ensure System Roles Exist
            var systemAdminRole = await context.Roles.FirstOrDefaultAsync(r => r.Name == "SystemAdmin");
            if (systemAdminRole == null)
            {
                systemAdminRole = new Role("SystemAdmin", RoleType.SystemAdmin, "admin", "Full system access", true);
                context.Roles.Add(systemAdminRole);
                
                // Create other default roles
                context.Roles.Add(new Role("TenantAdmin", RoleType.TenantAdmin, "manager", "Tenant administration", true));
                context.Roles.Add(new Role("Manager", RoleType.Manager, "manager", "Limited management", true));
                context.Roles.Add(new Role("Operator", RoleType.Operator, "operator", "Device control", true));
                context.Roles.Add(new Role("Viewer", RoleType.Viewer, "viewer", "View only", true));
                context.Roles.Add(new Role("Child", RoleType.Child, "child", "Child-safe access", true));
                
                await context.SaveChangesAsync();
            }

            // 3. Ensure Admin User Exists
            var adminUser = await context.Users.FirstOrDefaultAsync(u => u.UserName == "admin");
            if (adminUser == null)
            {
                var passwordHash = HashPassword("123456");
                adminUser = new User("admin", "admin@iotendra.com", systemTenant.Id, systemAdminRole.Id);
                adminUser.SetPassword(passwordHash);
                context.Users.Add(adminUser);
            }
            else
            {
                // Ensure password is always 123456 and role is correct
                var passwordHash = HashPassword("123456");
                adminUser.SetPassword(passwordHash);
                adminUser.UpdateRole(systemAdminRole.Id);
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedDevicesAsync(ApplicationDbContext context)
        {
            Console.WriteLine("--- SEEDING SYSTEM DEVICES ---");
            
            // Get System Tenant for claiming devices
            var systemTenant = await context.Tenants.FirstOrDefaultAsync(t => t.Name == "System Owner");
            
            // Device definitions: (Name, SerialNumber, MqttTopic, Type)
            var devicesToSeed = new[]
            {
                ("Temperature Sensor", "SENSOR-TEMP-001", "home/sensors/temperature", DeviceType.Sensor),
                ("Motion Sensor", "SENSOR-MOTION-001", "home/sensors/motion", DeviceType.Sensor),
                ("Water Leak Sensor", "SENSOR-WATER-001", "home/sensors/waterleak", DeviceType.Sensor),
                ("Curtain Controller", "SENSOR-CURTAIN-001", "home/sensors/curtain", DeviceType.Actuator),
                ("Light Sensor", "SENSOR-LIGHT-001", "home/sensors/light", DeviceType.Sensor),
                ("CO2/Smoke Sensor", "SENSOR-CO2-001", "home/sensors/co2smoke", DeviceType.Sensor)
            };

            foreach (var (name, serial, topic, type) in devicesToSeed)
            {
                var existing = await context.Devices.FirstOrDefaultAsync(d => d.SerialNumber == serial);
                if (existing == null)
                {
                    var device = new Device(name, serial, topic, type);
                    if (systemTenant != null)
                    {
                        device.Claim(systemTenant.Id);
                    }
                    context.Devices.Add(device);
                    Console.WriteLine($"Seeded Device: {serial} - {name}");
                }
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedReadingsAsync(ApplicationDbContext context, ISensorReadingRepository repository)
        {
            Console.WriteLine("--- SEEDING SENSOR READINGS (MOCK HISTORY) ---");
            
            var now = DateTime.UtcNow;
            var random = new Random();

            var devices = await context.Devices.ToListAsync();
            var readingsToInsert = new List<SensorReading>();
            
            foreach (var device in devices)
            {
                // Check integrity via Mongo Repo
                var count = await repository.CountByDeviceAsync(device.Id);
                if (count > 0) continue;

                Console.WriteLine($"Generating history for {device.Name}...");

                // 48 hours of data (hourly)
                for (int i = 0; i < 48; i++)
                {
                    var time = now.AddHours(-i);
                    double value = 0;
                    string unit = "";
                    
                    if (device.Name.Contains("Temperature")) 
                    {
                        // 18 - 25 C with some sine wave Simulation? Random is fine.
                        value = 21 + (random.NextDouble() * 4) - 2; 
                        unit = "°C";
                    }
                    else if (device.Name.Contains("Light")) 
                    {
                        // Day/Night cycle approx
                        var hour = time.Hour;
                        bool isDay = hour > 6 && hour < 20;
                        value = isDay ? random.Next(60, 100) : random.Next(0, 20);
                        unit = "%";
                    }
                    else if (device.Name.Contains("Motion")) 
                    {
                        value = random.NextDouble() > 0.8 ? 1 : 0; 
                        unit = "";
                    }
                    else if (device.Name.Contains("Water"))
                    {
                        value = 0; // Default Safe
                        unit = "";
                    }
                    else if (device.Name.Contains("Curtain"))
                    {
                         value = random.Next(0, 2); 
                         unit = "";
                    }
                     else if (device.Name.Contains("CO2") || device.Name.Contains("Smoke"))
                    {
                        value = 400 + random.Next(0, 100); 
                        unit = "ppm";
                    }

                    readingsToInsert.Add(new SensorReading(device.Id, value, unit, time));
                }
            }
            
            if (readingsToInsert.Any())
            {
                await repository.InsertManyAsync(readingsToInsert);
                Console.WriteLine($"Seeded {readingsToInsert.Count} historical readings.");
            }
        }

        private static string HashPassword(string password)
        {
            using var sha = SHA256.Create();
            var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(password));
            return Convert.ToBase64String(bytes);
        }
    }
}
