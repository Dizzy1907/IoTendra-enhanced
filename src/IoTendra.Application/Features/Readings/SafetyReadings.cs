using IoTendra.Application.Common;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.Features.Readings
{
    /// <summary>
    /// A device has one kind, so smoke or water from something else gets its own device, and the other readings
    /// of a smoke device get theirs: otherwise a reading could be shown as smoke, or smoke as another reading.
    /// </summary>
    public static class SafetyReadings
    {
        public static string OwnName(string deviceName, string safetyKind) =>
            $"{deviceName} {(safetyKind == "Smoke" ? "Smoke" : "Water Leak")}";

        /// <summary>Where the non-safety readings of a smoke or leak device go: its kind must stay true.</summary>
        public static string ReadingsName(string deviceName) => $"{deviceName} Readings";

        /// <summary>
        /// Other readings first, so a new device is made by them and smoke or leak then gets its own device:
        /// the names no longer depend on the order of the keys in the board's message.
        /// </summary>
        public static List<CreateReadingCommand> NonSafetyFirst(IEnumerable<CreateReadingCommand> fromOneMessage) =>
            fromOneMessage.OrderBy(c => c.SafetyKind != null).ToList(); // OrderBy keeps the order within each group

        public static bool HasSafetyKind(Device device) =>
            device.Type == DeviceType.Sensor && device.SensorType?.ToLowerInvariant() is "smoke" or "leak" or "waterleak" or "water";

        /// <summary>
        /// May this device carry readings of that safety kind? One with no kind only if its name says smoke or leak:
        /// it may be a sensor that also sends other readings, and those must not look like smoke.
        /// </summary>
        public static bool Fits(Device device, string safetyKind)
        {
            if (device.Type != DeviceType.Sensor) return false;
            var kind = device.SensorType?.ToLowerInvariant();
            return (string.IsNullOrEmpty(kind) && AlarmAudience.LooksLikeSafetyName(device.Name))
                || kind == safetyKind.ToLowerInvariant()
                || (safetyKind == "Leak" && kind is "waterleak" or "water");
        }
    }
}
