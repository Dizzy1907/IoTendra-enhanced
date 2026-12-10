using System.Collections.Concurrent;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Rules;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Common.Services
{
    public static class OfflineSensors
    {
        /// <summary>
        /// For each active "NoData > minutes" rule: one alarm when its sensor has been silent longer than that, and none more until it has been back.
        /// shortcut: remembered in memory only, so after a restart a sensor that is still silent is reported once more.
        /// Returns how many alarms were sent.
        /// </summary>
        public static async Task<int> CheckAsync(IApplicationDbContext db, INotificationService notifier, ConcurrentDictionary<Guid, DateTime> reported,
            DateTime nowUtc, CancellationToken cancellationToken, Func<Device, string, Task>? tellEveryone = null)
        {
            var rules = await db.AutomationRules.Where(r => r.IsActive && r.Condition.StartsWith("NoData")).ToListAsync(cancellationToken);
            var sent = 0;
            foreach (var rule in rules)
            {
                if (RuleCondition.NoDataMinutes(rule.Condition) is not double minutes) continue;
                var device = await db.Devices.FirstOrDefaultAsync(d => d.Type == DeviceType.Sensor && d.Name == rule.TriggerDevice, cancellationToken);
                if (device?.LastSeen is not DateTime seen) continue; // never heard from: nothing to compare with

                if (nowUtc - seen <= TimeSpan.FromMinutes(minutes)) { reported.TryRemove(device.Id, out _); continue; }
                if (!reported.TryAdd(device.Id, nowUtc)) continue;
                try
                {
                    var message = $"{device.Name} has sent nothing for {minutes:0.#} minutes. Check its power and Wi-Fi.";
                    await notifier.SendAlarm("Sensor offline", message, device);
                    sent++;
                    // A smoke or leak detector that is dead protects nobody, so everyone is told, by email and text too.
                    if (tellEveryone != null && AlarmAudience.IsSafety(device))
                    {
                        try { await tellEveryone(device, message); }
                        catch { /* the popup and bell are out; email and text are best effort and must not make the bell repeat */ }
                    }
                }
                catch
                {
                    reported.TryRemove(device.Id, out _); // try again next minute
                    throw;
                }
            }
            return sent;
        }
    }
}
