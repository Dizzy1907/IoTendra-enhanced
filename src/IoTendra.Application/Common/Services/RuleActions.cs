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
        public static bool JustBecameTrue(Func<double, bool> condition, double current, double? previous) =>
            condition(current) && (previous == null || !condition(previous.Value));
    }
}
