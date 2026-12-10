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
        /// A rule switches its device once, when the condition becomes true. It does not repeat on every reading,
        /// so a person can switch the device back while the condition still holds.
        /// </summary>
        /// <summary>
        /// Should a rule switch its device for this reading? When the earlier reading cannot be read, it cannot tell
        /// whether the condition just became true, so it switches at most once every 30 seconds while the condition holds.
        /// </summary>
        public static bool ShouldSwitch(Func<double, bool> condition, double current, double? previous, bool previousReadable, DateTime? lastBlindSwitch, DateTime nowUtc)
        {
            if (!condition(current)) return false;
            if (previousReadable) return previous == null || !condition(previous.Value);
            return lastBlindSwitch == null || nowUtc - lastBlindSwitch.Value >= TimeSpan.FromSeconds(30);
        }

        public static bool JustBecameTrue(Func<double, bool> condition, double current, double? previous) =>
            condition(current) && (previous == null || !condition(previous.Value));
    }
}
