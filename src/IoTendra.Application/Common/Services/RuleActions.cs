namespace IoTendra.Application.Common.Services
{
    public static class RuleActions
    {
        /// <summary>true = turn on, false = turn off, null = the rule only notifies. Old rules used several spellings.</summary>
        public static bool? Wanted(string? action) =>
            (action ?? "").ToLowerInvariant().Replace("_", "").Replace("-", "").Replace(" ", "") switch
            {
                "turnon" or "on" => true,
                "turnoff" or "off" => false,
                _ => null
            };

        /// <summary>
        /// A rule acts (switches or alerts) once, when the condition becomes true, not on every reading. When the earlier
        /// reading cannot be read it cannot tell, so it acts at most once every 30 seconds while the condition holds.
        /// </summary>
        public static bool ShouldFire(Func<double, bool> condition, double current, double? previous, bool previousReadable, DateTime? lastBlindAct, DateTime nowUtc)
        {
            if (!condition(current)) return false;
            if (previousReadable) return JustBecameTrue(condition, current, previous);
            return lastBlindAct == null || nowUtc - lastBlindAct.Value >= TimeSpan.FromSeconds(30);
        }

        public static bool JustBecameTrue(Func<double, bool> condition, double current, double? previous) =>
            condition(current) && (previous == null || !condition(previous.Value));
    }
}
