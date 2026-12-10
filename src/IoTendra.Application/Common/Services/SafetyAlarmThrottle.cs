using System.Collections.Concurrent;

namespace IoTendra.Application.Common.Services
{
    /// <summary>
    /// When to raise a smoke or leak alarm: at once, again every 5 minutes while it goes on (popup and buzzer), and again for a new
    /// event once a "clear" has been seen. Email and text go out for a new event and then at most every 30 minutes.
    /// Kept in memory, so after a restart an ongoing alarm is raised again.
    /// </summary>
    public class SafetyAlarmThrottle
    {
        private static readonly TimeSpan Repeat = TimeSpan.FromMinutes(5);
        private static readonly TimeSpan FullRepeat = TimeSpan.FromMinutes(30);
        // After a "clear", wait this long after the last alarm, so a flickering sensor does not flood.
        private static readonly TimeSpan Flicker = TimeSpan.FromMinutes(1);
        // After a failed alarm. Not at once, or a lasting fault would send email on every reading.
        private static readonly TimeSpan Retry = TimeSpan.FromSeconds(30);

        // FullAt: when email and text last went out (null: not for this event yet).
        private record Entry(DateTime Next, DateTime Raised, DateTime? FullAt);
        private readonly ConcurrentDictionary<Guid, Entry> _raised = new();

        public bool ShouldRaise(Guid deviceId, bool active, DateTime nowUtc)
        {
            var known = _raised.TryGetValue(deviceId, out var entry);
            if (!active)
            {
                if (known)
                {
                    var afterFlicker = entry!.Raised + Flicker;
                    // A clear ends the event: the next alarm is a new one and is sent in full.
                    _raised[deviceId] = new Entry(afterFlicker < entry.Next ? afterFlicker : entry.Next, entry.Raised, null);
                }
                return false;
            }
            if (known && nowUtc < entry!.Next) return false;
            _raised[deviceId] = new Entry(nowUtc + Repeat, nowUtc, known ? entry!.FullAt : null);
            return true;
        }

        /// <summary>Call right after ShouldRaise said yes: should this one also go by email and text? Marks it as sent.</summary>
        public bool FullAlertDue(Guid deviceId, DateTime nowUtc)
        {
            if (!_raised.TryGetValue(deviceId, out var entry)) return true;
            if (entry.FullAt is DateTime last && nowUtc < last + FullRepeat) return false;
            _raised[deviceId] = entry with { FullAt = nowUtc };
            return true;
        }

        public DateTime? NextAllowed(Guid deviceId) => _raised.TryGetValue(deviceId, out var e) ? e.Next : null;

        /// <summary>The alarm could not be sent: allow another try soon, in full.</summary>
        public void Failed(Guid deviceId, DateTime nowUtc) => _raised[deviceId] = new Entry(nowUtc + Retry, nowUtc, null);
    }
}
