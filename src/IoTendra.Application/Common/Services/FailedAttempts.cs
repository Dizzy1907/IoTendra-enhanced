using System.Collections.Concurrent;

namespace IoTendra.Application.Common.Services
{
    /// <summary>
    /// Locks a name or email for 15 minutes after 5 failed tries (passwords, activation codes). Kept in memory, so a restart clears it.
    /// shortcut: one server only, and someone who knows a username can lock that person out for 15 minutes; use the database if there are several servers.
    /// </summary>
    public class FailedAttempts
    {
        private const int Max = 5;
        private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
        private readonly ConcurrentDictionary<string, (int Count, DateTime Since)> _failures = new();

        public bool IsLocked(string key, DateTime nowUtc) =>
            _failures.TryGetValue(Normal(key), out var f) && nowUtc < f.Since + Window && f.Count >= Max;

        public void Failed(string key, DateTime nowUtc)
        {
            if (_failures.Count > 10_000) // names are typed by whoever calls us, so the list must not grow without end
                foreach (var old in _failures.Where(e => nowUtc >= e.Value.Since + Window).Select(e => e.Key).ToList()) _failures.TryRemove(old, out _);
            _failures.AddOrUpdate(Normal(key), (1, nowUtc),
                (_, f) => nowUtc >= f.Since + Window ? (1, nowUtc) : (f.Count + 1, f.Since));
        }

        public void Clear(string key) => _failures.TryRemove(Normal(key), out _);

        private static string Normal(string key) => key.Trim().ToLowerInvariant();
    }
}
