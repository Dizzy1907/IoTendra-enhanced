using System.Collections.Concurrent;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Readings
{
    /// <summary>
    /// Names that boards sent but nobody added, so an Admin can pick one when adding the sensor instead of guessing the spelling.
    /// shortcut: kept in memory (gone after a restart; a running board is heard again within seconds), 50 names, the oldest dropped.
    /// </summary>
    public static class UnknownDevices
    {
        private const int Max = 50;
        private static readonly TimeSpan Keep = TimeSpan.FromHours(24);
        private static readonly ConcurrentDictionary<string, DateTime> Heard = new();

        public static void Record(string name, DateTime nowUtc)
        {
            if (name.Length == 0 || name.Length > 60) return; // no real board name is longer than the limit an Admin can add
            Heard[name] = nowUtc;
            if (Heard.Count > Max)
                foreach (var oldest in Heard.OrderBy(h => h.Value).Take(Heard.Count - Max).ToList()) Heard.TryRemove(oldest.Key, out _);
        }

        public static List<string> Recent(DateTime nowUtc) =>
            Heard.Where(h => nowUtc - h.Value < Keep).OrderByDescending(h => h.Value).Select(h => h.Key).ToList();

        /// <summary>The recent names that no sensor has been added for since (capital letters do not matter).</summary>
        public static async Task<List<string>> NotAddedAsync(IApplicationDbContext db, DateTime nowUtc, CancellationToken cancellationToken)
        {
            var names = (await db.Devices.Select(d => d.Name).ToListAsync(cancellationToken)).Select(n => n.ToLowerInvariant()).ToHashSet();
            var topics = (await db.Devices.Select(d => d.MqttTopic).ToListAsync(cancellationToken)).Select(t => t.ToLowerInvariant()).ToHashSet();
            return Recent(nowUtc).Where(n =>
            {
                var lower = n.Trim().ToLowerInvariant();
                return !names.Contains(lower) && !topics.Contains("home/" + lower);
            }).ToList();
        }
    }
}
