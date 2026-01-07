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

            // 2. Ensure System Admin Role Exists (look for role created by InitializeSystemRolesAsync)
            var systemAdminRole = await context.Roles.FirstOrDefaultAsync(r => r.Type == RoleType.SystemAdmin);
            if (systemAdminRole == null)
            {
                // If InitializeSystemRolesAsync hasn't run yet, create it here
                systemAdminRole = new Role("System Admin", RoleType.SystemAdmin, "admin", "Full system access", true);
                context.Roles.Add(systemAdminRole);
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

            // 4. Ensure Manager User Exists (as reported by user)
            var managerUser = await context.Users.FirstOrDefaultAsync(u => u.UserName == "manager");
            if (managerUser == null)
            {
                // Find or create Manager Role
                var managerRole = await context.Roles.FirstOrDefaultAsync(r => r.Name == "Manager");
                if (managerRole != null) 
                {
                    var passwordHash = HashPassword("123456");
                    managerUser = new User("manager", "manager@iotendra.com", systemTenant.Id, managerRole.Id);
                    managerUser.SetPassword(passwordHash);
                    context.Users.Add(managerUser);
                    Console.WriteLine("Seeded Manager User");
                }
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedDevicesAsync(ApplicationDbContext context)
        {
            Console.WriteLine("--- SEEDING SYSTEM DEVICES ---");
            
            // Get System Tenant for claiming devices
            var systemTenant = await context.Tenants.FirstOrDefaultAsync(t => t.Name == "System Owner");
            
            // Device definitions: (Name, SerialNumber, MqttTopic, Type, Room)
            var devicesToSeed = new (string Name, string Serial, string Topic, DeviceType Type, string Room)[]
            {
                // Empty
            };

            // EXPLICIT REMOVAL OF DUMMY DEVICES
            var dummySerials = new[] { 
                "SENSOR-TEMP-001", "SENSOR-MOTION-001", "SENSOR-WATER-001", 
                "SENSOR-CURTAIN-001", "SENSOR-LIGHT-001", "SENSOR-CO2-001" 
            };
            
            var dummies = await context.Devices.Where(d => dummySerials.Contains(d.SerialNumber)).ToListAsync();
            if (dummies.Any())
            {
                context.Devices.RemoveRange(dummies);
                await context.SaveChangesAsync();
                Console.WriteLine($"Removed {dummies.Count} dummy devices.");
            }

            // Ensure all 8 Frontend Rooms exist in Backend
            var roomsToEnsure = new[] 
            { 
                "Living Room", "Kitchen", "Bedroom", "Bathroom", "Hallway", // Existing
                "Garage", "Sitting Room", "Kids Room" // New
            };

            foreach (var roomName in roomsToEnsure)
            {
                // 1. Resolve Room (SubAccount)
                SubAccount? room = null;
                if (systemTenant != null)
                {
                    room = await context.SubAccounts
                        .FirstOrDefaultAsync(s => s.Name == roomName && s.TenantId == systemTenant.Id);
                    
                    if (room == null)
                    {
                        room = new SubAccount 
                        { 
                            Name = roomName, 
                            TenantId = systemTenant.Id,
                            Description = "Auto-created room via Seeder" 
                        };
                        context.SubAccounts.Add(room);
                        // Save immediately to ensure ID is generated if we were adding devices
                        await context.SaveChangesAsync(); 
                        Console.WriteLine($"Seeded Room: {roomName}");
                    }
                }
            }

            // Skip device loop if empty
            foreach (var (name, serial, topic, type, roomName) in devicesToSeed)
            {
                // 1. Resolve Room (SubAccount)
                SubAccount? room = null;
                if (!string.IsNullOrEmpty(roomName) && systemTenant != null)
                {
                    room = await context.SubAccounts
                        .FirstOrDefaultAsync(s => s.Name == roomName && s.TenantId == systemTenant.Id);
                    
                    if (room == null)
                    {
                        room = new SubAccount 
                        { 
                            Name = roomName, 
                            TenantId = systemTenant.Id,
                            Description = "Auto-created room via Seeder" 
                        };
                        context.SubAccounts.Add(room);
                        await context.SaveChangesAsync(); // Save to generate ID
                        Console.WriteLine($"Seeded Room: {roomName}");
                    }
                }

                // 2. Resolve Device
                var device = await context.Devices.FirstOrDefaultAsync(d => d.SerialNumber == serial);
                bool isNew = false;

                if (device == null)
                {
                    device = new Device(name, serial, topic, type, roomName);
                    if (systemTenant != null)
                    {
                        device.Claim(systemTenant.Id);
                    }
                    isNew = true;
                }

                // 3. Ensure Room Assignment is correct (Self-healing)
                if (room != null && device.SubAccountId != room.Id)
                {
                   // We need to use reflection or a new method because AssignToSubAccount checks for Claim but we just claimed it.
                   // Actually AssignToSubAccount works if claimed.
                   try 
                   {
                        device.AssignToSubAccount(room.Id);
                        if (!isNew) Console.WriteLine($"Corrected Room for: {serial} -> {roomName}");
                   }
                   catch (Exception ex)
                   {
                       Console.WriteLine($"Failed to assign room for {serial}: {ex.Message}");
                   }
                }

                if (isNew)
                {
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
