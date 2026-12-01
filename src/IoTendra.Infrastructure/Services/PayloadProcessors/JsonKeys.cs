using System.Text.Json;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public static class JsonKeys
    {
        /// <summary>
        /// Like TryGetProperty, but ignores capitals: a board that sends "smoke" for "Smoke" must still raise the alarm.
        /// </summary>
        public static bool TryGetAnyCase(this JsonElement element, string key, out JsonElement value)
        {
            if (element.ValueKind == JsonValueKind.Object)
                foreach (var property in element.EnumerateObject())
                    if (property.Name.Equals(key, StringComparison.OrdinalIgnoreCase))
                    {
                        value = property.Value;
                        return true;
                    }
            value = default;
            return false;
        }
    }
}
