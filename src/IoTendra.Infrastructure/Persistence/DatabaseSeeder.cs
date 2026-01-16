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
                new Role("HomeOwner", RoleType.HomeOwner, "homeowner", "Home owner with full management", true),
                new Role("Adult", RoleType.Adult, "adult", "Full control over devices and rooms", true),
                new Role("Child", RoleType.Child, "child", "Limited access to devices", true)
            };

            foreach (var role in systemRoles)
            {
                if (!await context.Roles.AnyAsync(r => r.Type == role.Type))
                {
                    context.Roles.Add(role);
                }
                else
                {
                    // Update existing role to ensure IsSystemRole is true
                    var existingRole = await context.Roles.FirstAsync(r => r.Type == role.Type);
                    if (!existingRole.IsSystemRole)
                    {
                        typeof(Role).GetProperty(nameof(Role.IsSystemRole))?.SetValue(existingRole, true);
                    }
                }
            }

            await context.SaveChangesAsync();
        }
        public static async Task SeedPermissionsAsync(ApplicationDbContext context)
        {
            
            var permissions = new List<Permission>
            {
                // User Management
                new Permission("User.View", PermissionCategory.User, "View users", true),
                new Permission("User.Create", PermissionCategory.User, "Create new users", true),
                new Permission("User.Edit", PermissionCategory.User, "Edit user details", true),
                new Permission("User.Delete", PermissionCategory.User, "Delete users", true),
                new Permission("User.Manage", PermissionCategory.User, "Full user management", true),

                // Role Management
                new Permission("Role.View", PermissionCategory.User, "View roles", true),
                new Permission("Role.Manage", PermissionCategory.User, "Create and edit roles", true),

                // Device Management
                new Permission("Device.View", PermissionCategory.Device, "View devices", true),
                new Permission("Device.Control", PermissionCategory.Device, "Control devices", true),
                new Permission("Device.Manage", PermissionCategory.Device, "Add/Remove devices", true),
                
                // System & Reports
                new Permission("System.Manage", PermissionCategory.System, "System configuration", true),
                new Permission("Report.View", PermissionCategory.Report, "View system reports", true),
                
                // Room
                new Permission("Room.Manage", PermissionCategory.System, "Manage rooms", true)
            };

            foreach (var p in permissions)
            {
                if (!await context.Permissions.AnyAsync(x => x.Name == p.Name))
                {
                    context.Permissions.Add(p);
                }
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedAdminUserAsync(ApplicationDbContext context)
        {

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

            // 2. Ensure System Admin Role Exists
            await SeedSystemRolesAsync(context);
            var systemAdminRole = await context.Roles.FirstAsync(r => r.Type == RoleType.Admin);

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
                }
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedRolePermissionsAsync(ApplicationDbContext context)
        {

            // Get all roles
            var roles = await context.Roles.ToListAsync();
            var allPermissions = await context.Permissions.ToListAsync();

            foreach (var role in roles)
            {
                // Get hardcoded permissions for this role type
                var permissionNames = role.GetHardcodedPermissions();

                foreach (var permName in permissionNames)
                {
                    var permission = allPermissions.FirstOrDefault(p => p.Name == permName);
                    if (permission == null)
                    {
                        continue;
                    }

                    // Check if role-permission mapping already exists
                    var exists = await context.RolePermissions
                        .AnyAsync(rp => rp.RoleId == role.Id && rp.PermissionId == permission.Id);

                    if (!exists)
                    {
                        var rolePermission = new RolePermission(role.Id, permission.Id, true);
                        context.RolePermissions.Add(rolePermission);
                    }
                }
            }

            await context.SaveChangesAsync();
        }

        public static async Task SeedDevicesAsync(ApplicationDbContext context)
        {
            
            // Get System Tenant for claiming devices
            var systemTenant = await context.Tenants.FirstOrDefaultAsync(t => t.Name == "System Owner");
            
            // Device definitions: (Name, SerialNumber, MqttTopic, Type, Room)
            var devicesToSeed = new (string Name, string Serial, string Topic, DeviceType Type, string Room)[]
            {
                // Kitchen (13 devices)
                ("Kitchen Window 1 - Left", "KITCH-WIN-L1", "kitchen/window/L1", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Window 1 - Right", "KITCH-WIN-R1", "kitchen/window/R1", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Window 2 - Left", "KITCH-WIN-L2", "kitchen/window/L2", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Window 2 - Right", "KITCH-WIN-R2", "kitchen/window/R2", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Window 3 - Left", "KITCH-WIN-L3", "kitchen/window/L3", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Window 3 - Right", "KITCH-WIN-R3", "kitchen/window/R3", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Curtain 1", "KITCH-CURT-1", "kitchen/curtain/1", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Curtain 2", "KITCH-CURT-2", "kitchen/curtain/2", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Curtain 3", "KITCH-CURT-3", "kitchen/curtain/3", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Ceiling Light 1", "KITCH-LIT-1", "kitchen/light/1", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Ceiling Light 2", "KITCH-LIT-2", "kitchen/light/2", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Night Light", "KITCH-LIT-3", "kitchen/light/3", DeviceType.Actuator, "Kitchen"),
                ("Kitchen Door", "KITCH-DOOR-1", "kitchen/door/1", DeviceType.Actuator, "Kitchen"),

                // Parent Bedroom (6 devices)
                ("Parent Bedroom Door", "PBEDROOM-DOOR-1", "parent_bedroom/door/1", DeviceType.Actuator, "Parent Bedroom"),
                ("Parent Bedroom Ceiling Light", "PBEDROOM-LIT-1", "parent_bedroom/light/1", DeviceType.Actuator, "Parent Bedroom"),
                ("Parent Bedroom Night Light", "PBEDROOM-LIT-2", "parent_bedroom/light/2", DeviceType.Actuator, "Parent Bedroom"),
                ("Parent Bedroom Curtain", "PBEDROOM-CURT-1", "parent_bedroom/curtain/1", DeviceType.Actuator, "Parent Bedroom"),
                ("Parent Bedroom Window - Left", "PBEDROOM-WIN-L1", "parent_bedroom/window/L1", DeviceType.Actuator, "Parent Bedroom"),
                ("Parent Bedroom Window - Right", "PBEDROOM-WIN-R1", "parent_bedroom/window/R1", DeviceType.Actuator, "Parent Bedroom"),

                // Child Bedroom (9 devices)
                ("Kids Room Door", "CBEDROOM-DOOR-1", "child_bedroom/door/1", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Ceiling Light", "CBEDROOM-LIT-1", "child_bedroom/light/1", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Night Light", "CBEDROOM-LIT-2", "child_bedroom/light/2", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Curtain 1", "CBEDROOM-CURT-1", "child_bedroom/curtain/1", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Curtain 2", "CBEDROOM-CURT-2", "child_bedroom/curtain/2", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Window 1 - Left", "CBEDROOM-WIN-L1", "child_bedroom/window/L1", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Window 1 - Right", "CBEDROOM-WIN-R1", "child_bedroom/window/R1", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Window 2 - Left", "CBEDROOM-WIN-L2", "child_bedroom/window/L2", DeviceType.Actuator, "Kids Room"),
                ("Kids Room Window 2 - Right", "CBEDROOM-WIN-R2", "child_bedroom/window/R2", DeviceType.Actuator, "Kids Room"),

                // Garage (3 devices)
                ("Garage Main Entry", "GARAGE-DOOR-1", "garage/door/1", DeviceType.Actuator, "Garage"),
                ("Garage Exit Door", "GARAGE-DOOR-2", "garage/door/2", DeviceType.Actuator, "Garage"),
                ("Garage Ceiling Light", "GARAGE-LIT-1", "garage/light/1", DeviceType.Actuator, "Garage"),

                // Hall (3 devices)
                ("Hall Front Door", "HALL-DOOR-1", "hall/door/1", DeviceType.Actuator, "Hall"),
                ("Hall Closet Door", "HALL-DOOR-2", "hall/door/2", DeviceType.Actuator, "Hall"),
                ("Hall Chandelier", "HALL-LIT-1", "hall/light/1", DeviceType.Actuator, "Hall"),

                // Corridor (2 devices)
                ("Corridor Ceiling Light 1", "CORRIDOR-LIT-1", "corridor/light/1", DeviceType.Actuator, "Corridor"),
                ("Corridor Ceiling Light 2", "CORRIDOR-LIT-2", "corridor/light/2", DeviceType.Actuator, "Corridor"),

                // ========== SENSORS ==========
                // Kitchen Sensors
                ("Kitchen Temperature Sensor", "KITCH-TEMP-1", "kitchen/sensor/temperature", DeviceType.Sensor, "Kitchen"),
                ("Kitchen Light Sensor", "KITCH-LIGHT-1", "kitchen/sensor/light", DeviceType.Sensor, "Kitchen"),
                ("Kitchen Motion Sensor", "KITCH-MOTION-1", "kitchen/sensor/motion", DeviceType.Sensor, "Kitchen"),
                ("Kitchen Smoke Sensor", "KITCH-SMOKE-1", "kitchen/sensor/smoke", DeviceType.Sensor, "Kitchen"),

                // Parent Bedroom Sensors
                ("Parent Bedroom Temperature Sensor", "PBEDROOM-TEMP-1", "parent_bedroom/sensor/temperature", DeviceType.Sensor, "Parent Bedroom"),
                ("Parent Bedroom Light Sensor", "PBEDROOM-LIGHT-1", "parent_bedroom/sensor/light", DeviceType.Sensor, "Parent Bedroom"),
                ("Parent Bedroom Motion Sensor", "PBEDROOM-MOTION-1", "parent_bedroom/sensor/motion", DeviceType.Sensor, "Parent Bedroom"),

                // Kids Room Sensors
                ("Kids Room Temperature Sensor", "CBEDROOM-TEMP-1", "child_bedroom/sensor/temperature", DeviceType.Sensor, "Kids Room"),
                ("Kids Room Light Sensor", "CBEDROOM-LIGHT-1", "child_bedroom/sensor/light", DeviceType.Sensor, "Kids Room"),
                ("Kids Room Motion Sensor", "CBEDROOM-MOTION-1", "child_bedroom/sensor/motion", DeviceType.Sensor, "Kids Room"),

                // Hall Sensors
                ("Hall Temperature Sensor", "HALL-TEMP-1", "hall/sensor/temperature", DeviceType.Sensor, "Hall"),
                ("Hall Motion Sensor", "HALL-MOTION-1", "hall/sensor/motion", DeviceType.Sensor, "Hall"),

                // Garage Sensors
                ("Garage Motion Sensor", "GARAGE-MOTION-1", "garage/sensor/motion", DeviceType.Sensor, "Garage"),
                ("Garage Smoke Sensor", "GARAGE-SMOKE-1", "garage/sensor/smoke", DeviceType.Sensor, "Garage"),

                // Corridor Sensors
                ("Corridor Motion Sensor", "CORRIDOR-MOTION-1", "corridor/sensor/motion", DeviceType.Sensor, "Corridor"),
                ("Corridor Light Sensor", "CORRIDOR-LIGHT-1", "corridor/sensor/light", DeviceType.Sensor, "Corridor"),

                // Bathroom Sensors
                ("Bathroom Temperature Sensor", "BATH-TEMP-1", "bathroom/sensor/temperature", DeviceType.Sensor, "Bathroom"),
                ("Bathroom Humidity Sensor", "BATH-HUMID-1", "bathroom/sensor/humidity", DeviceType.Sensor, "Bathroom"),
                ("Bathroom Motion Sensor", "BATH-MOTION-1", "bathroom/sensor/motion", DeviceType.Sensor, "Bathroom")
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
            }

            // Ensure all 8 Frontend Rooms exist in Backend
            var roomsToEnsure = new[] 
            { 
                "Kitchen", "Bathroom", // Existing
                "Garage", "Kids Room", "Parent Bedroom", "Corridor", "Hall" // New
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
                   }
                   catch (Exception ex)
                   {
                   }
                }

                // 4. Update SensorType for sensors (Seeder logic)
                if (device.Type == DeviceType.Sensor)
                {
                    if (name.Contains("Motion")) device.UpdateSensorType("Motion");
                    else if (name.Contains("Heat") || name.Contains("Temperature")) device.UpdateSensorType("Heat");
                    else if (name.Contains("Humidity")) device.UpdateSensorType("Humidity");
                    else if (name.Contains("Light")) device.UpdateSensorType("Light");
                    else if (name.Contains("Smoke")) device.UpdateSensorType("Smoke");
                }

                if (isNew)
                {
                    context.Devices.Add(device);
                }
            }
            
            await context.SaveChangesAsync();
        }

        public static async Task SeedReadingsAsync(ApplicationDbContext context, ISensorReadingRepository repository)
        {
            
            var now = DateTime.UtcNow;
            var random = new Random();

            var devices = await context.Devices.ToListAsync();
            var readingsToInsert = new List<SensorReading>();
            
            foreach (var device in devices)
            {
                // Check integrity via Mongo Repo
                var count = await repository.CountByDeviceAsync(device.Id);
                if (count > 0) continue;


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
            }
        }

        public static async Task SeedSmartScenesAsync(ApplicationDbContext context)
        {
            if (await context.SmartScenes.AnyAsync()) return;

            var kitchenCurtain = await context.Devices.FirstOrDefaultAsync(d => d.SerialNumber == "KITCH-CURT-1");
            var cinemaLight = await context.Devices.FirstOrDefaultAsync(d => d.SerialNumber == "KITCH-LIT-1");

            var scenes = new List<SmartScene>();

            if (kitchenCurtain != null)
            {
                var gmScene = new SmartScene(
                    "Good Morning Kitchen",
                    "Kitchen",
                    SceneTemplateType.GoodMorning,
                    kitchenCurtain.Id,
                    "OPEN",
                    "0 7 * * *"
                );
                gmScene.UpdateDetails("Good Morning Kitchen", "Opens curtains at 7 AM", "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=400&q=80");
                scenes.Add(gmScene);
            }

            if (cinemaLight != null)
            {
                var cinemaScene = new SmartScene(
                    "Cinema Mode",
                    "Kitchen", // Demo room
                    SceneTemplateType.CinemaMode,
                    cinemaLight.Id,
                    "DIM_20",
                    ""
                );
                cinemaScene.UpdateDetails("Cinema Mode", "Dims lights for movie time", "assets/scenes/cinema.jpg");
                scenes.Add(cinemaScene);
            }

            if (scenes.Any())
            {
                context.SmartScenes.AddRange(scenes);
                await context.SaveChangesAsync();
            }
        }

        private static string HashPassword(string password)
        {
            return BCrypt.Net.BCrypt.HashPassword(password);
        }
    }
}
