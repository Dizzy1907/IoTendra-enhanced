using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Infrastructure.Utils
{
    /// <summary>
    /// Utility to remove Salon and Office rooms from existing database
    /// </summary>
    public static class DatabaseCleaner
    {
        public static async Task CleanupLegacyRoomsAsync(ApplicationDbContext context)
        {
            
            var roomsToRemove = new[] { 
                "Salon", "Office", "Offisce", 
                "Living Room", "Bedroom", "Hallway", "Sitting Room" 
            };
            
            // 1. Find and delete devices in these rooms
            var devicesToDelete = await context.Devices
                .Where(d => roomsToRemove.Contains(d.Room))
                .ToListAsync();
            
            if (devicesToDelete.Any())
            {
                context.Devices.RemoveRange(devicesToDelete);
            }
            
            // 2. Find and delete SmartScenes targeting these rooms
            var scenesToDelete = await context.SmartScenes
                .Where(s => roomsToRemove.Contains(s.RoomName))
                .ToListAsync();
            
            if (scenesToDelete.Any())
            {
                context.SmartScenes.RemoveRange(scenesToDelete);
            }
            
            // 3. Find and delete AutomationRules with these room devices
            var deviceNames = devicesToDelete.Select(d => d.Name).ToList();
            var rulesToDelete = await context.AutomationRules
                .Where(r => deviceNames.Contains(r.TriggerDevice) || deviceNames.Contains(r.ActionDevice))
                .ToListAsync();
            
            if (rulesToDelete.Any())
            {
                context.AutomationRules.RemoveRange(rulesToDelete);
            }
            
            // 4. Find and delete SubAccounts (Rooms) themselves
            var roomsToDelete = await context.SubAccounts
                .Where(s => roomsToRemove.Contains(s.Name))
                .ToListAsync();

            if (roomsToDelete.Any())
            {
                context.SubAccounts.RemoveRange(roomsToDelete);
            }

            await context.SaveChangesAsync();
            
        }
    }
}
