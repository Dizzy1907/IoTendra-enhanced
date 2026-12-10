using System.Text.Json;
using IoTendra.Infrastructure.Services.PayloadProcessors;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>Reads what a board sends. Bad input gives false, never an exception.</summary>
    public static class MqttPayload
    {
        /// <summary>{"State":"ON"|"OFF","CommandId":"..."}: CommandId is absent for unasked reports.</summary>
        public static bool TryParseStateReport(string payload, out bool on, out string? commandId)
        {
            on = false; commandId = null;
            try
            {
                using var json = JsonDocument.Parse(payload);
                if (json.RootElement.ValueKind != JsonValueKind.Object) return false;
                var state = json.RootElement.TryGetAnyCase("State", out var s) && s.ValueKind == JsonValueKind.String ? s.GetString()?.ToUpperInvariant() : null;
                if (state != "ON" && state != "OFF") return false;
                on = state == "ON";
                commandId = json.RootElement.TryGetAnyCase("CommandId", out var c) && c.ValueKind == JsonValueKind.String ? c.GetString() : null;
                return true;
            }
            catch (JsonException) { return false; }
        }
    }
}
