using System.Globalization;
using System.Text;
using IoTendra.Domain.Entities;

namespace IoTendra.Domain.Constants
{
    /// <summary>What a device is. Chosen by an Admin and stored in Device.SensorType (actuators too).</summary>
    public static class DeviceKinds
    {
        public static readonly string[] Actuators = { "Light", "Window", "Curtain", "Door" };

        /// <summary>"Leak" is shown as "Water leak", "Light" as "Light level". "Readings" holds the other readings of a smoke or leak device.</summary>
        public static readonly string[] Sensors = { "Temperature", "Humidity", "Motion", "Smoke", "Leak", "Light", "Readings" };

        public static bool IsValid(DeviceType type, string? kind) =>
            kind != null && (type == DeviceType.Actuator ? Actuators : Sensors).Contains(kind);

        /// <summary>A free board address such as "kids-room/light/1": only a-z, digits, '-' and '/'.</summary>
        public static string NewAddress(string room, string kind, ICollection<string> taken)
        {
            var prefix = $"{Slug(room)}/{kind.ToLowerInvariant()}/";
            var n = 1;
            // Older addresses may carry the "home/commands/" prefix.
            while (taken.Any(t => t == prefix + n || t == "home/commands/" + prefix + n)) n++;
            return prefix + n;
        }

        private static string Slug(string text)
        {
            var slug = new StringBuilder();
            // FormD splits "Ç" into "C" + accent; the dotless ı has no such form.
            foreach (var c in text.Replace('ı', 'i').Replace('İ', 'I').Normalize(NormalizationForm.FormD))
            {
                if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
                if (char.IsAsciiLetterOrDigit(c)) slug.Append(char.ToLowerInvariant(c));
                else if (slug.Length > 0 && slug[^1] != '-') slug.Append('-');
            }
            var result = slug.ToString().Trim('-');
            return result.Length == 0 ? "room" : result;
        }
    }
}
