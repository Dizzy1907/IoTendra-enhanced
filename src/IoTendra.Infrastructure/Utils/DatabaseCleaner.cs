using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Utils
{
    /// <summary>
    /// Utility to remove Salon and Office rooms from existing database
    /// </summary>
    public static class DatabaseCleaner
    {
        public static async Task RemoveSalonAndOfficeAsync(ApplicationDbContext context)
        {
            Console.WriteLine("[DatabaseCleaner] Starting removal of Salon and Office rooms...");
            
            var roomsToRemove = new[] { "Salon", "Office", "Offisce" }; // Include typo variant
            
            // 1. Find and delete devices in these rooms
            var devicesToDelete = await context.Devices
                .Where(d => roomsToRemove.Contains(d.Room))
                .ToListAsync();
            
            if (devicesToDelete.Any())
            {
                Console.WriteLine($"[DatabaseCleaner] Found {devicesToDelete.Count} devices to delete");
                context.Devices.RemoveRange(devicesToDelete);
            }
            
            // 2. Find and delete SmartScenes targeting these rooms
            var scenesToDelete = await context.SmartScenes
                .Where(s => roomsToRemove.Contains(s.RoomName))
                .ToListAsync();
            
            if (scenesToDelete.Any())
            {
                Console.WriteLine($"[DatabaseCleaner] Found {scenesToDelete.Count} scenes to delete");
                context.SmartScenes.RemoveRange(scenesToDelete);
            }
            
            // 3. Find and delete AutomationRules with these room devices
            var deviceNames = devicesToDelete.Select(d => d.Name).ToList();
            var rulesToDelete = await context.AutomationRules
                .Where(r => deviceNames.Contains(r.TriggerDevice) || deviceNames.Contains(r.ActionDevice))
                .ToListAsync();
            
            if (rulesToDelete.Any())
            {
                Console.WriteLine($"[DatabaseCleaner] Found {rulesToDelete.Count} automation rules to delete");
                context.AutomationRules.RemoveRange(rulesToDelete);
            }
            
            await context.SaveChangesAsync();
            
            Console.WriteLine("[DatabaseCleaner] ✅ Salon and Office rooms successfully removed from database");
        }
    }
}
