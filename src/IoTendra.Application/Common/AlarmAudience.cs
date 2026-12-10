using System.Text.RegularExpressions;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common
{
    /// <summary>Who gets an alarm: live, in the notification list, and by email, text and push.</summary>
    public static class AlarmAudience
    {
        // Only for older sensors that have no kind. Whole words, so "Water Temperature" is not a leak.
        private static readonly Regex SafetyName = new(@"\b(smoke|leak|flood)\b", RegexOptions.IgnoreCase);

        private static readonly Regex SmokeName = new(@"\bsmoke\b", RegexOptions.IgnoreCase);

        /// <summary>Smoke or water leak? The chosen kind decides; the name only for older sensors with no kind.</summary>
        public static bool IsSmoke(Device device) =>
            string.IsNullOrEmpty(device.SensorType) ? SmokeName.IsMatch(device.Name) : device.SensorType.Equals("smoke", StringComparison.OrdinalIgnoreCase);

        public static bool LooksLikeSafetyName(string name) => SafetyName.IsMatch(name);

        public static bool IsSafety(Device device) =>
            device.Type == DeviceType.Sensor && (string.IsNullOrEmpty(device.SensorType)
                ? SafetyName.IsMatch(device.Name)
                : device.SensorType.ToLowerInvariant() is "smoke" or "leak" or "waterleak" or "water");

        /// <summary>Admin and Adult get everything. A Child gets smoke and leak from any room, the rest only from their rooms.</summary>
        public static bool CanReceive(User userWithRole, Device? device)
        {
            if (userWithRole.UserRole == null) return false;
            if (userWithRole.UserRole.Type != RoleType.Child) return true;
            if (device == null) return false;
            return IsSafety(device)
                || (device.SubAccountId is Guid room && userWithRole.GetAllowedRoomIds().Contains(room));
        }
    }
}
