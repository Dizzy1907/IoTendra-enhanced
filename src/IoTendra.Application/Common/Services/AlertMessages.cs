namespace IoTendra.Application.Common.Services
{
    /// <summary>The words people read in alerts.</summary>
    internal static class AlertMessages
    {
        public static string ForRule(string ruleName, string? sensorType, string? deviceName, double value, string? room)
        {
            // The room if there is one, else the device name
            var locationPart = !string.IsNullOrEmpty(room) ? room : deviceName ?? "Unknown";

            // Detect sensor type from device name if SensorType is not set
            var effectiveSensorType = DetectSensorType(sensorType, deviceName);

            return effectiveSensorType switch
            {
                "motion" => value >= 1
                    ? $"Movement detected in {locationPart}! Someone or something is moving in this area."
                    : $"No more motion detected in {locationPart}. Area is now clear.",

                "smoke" => value >= 1
                    ? $"Smoke detected in {locationPart}! This could indicate a fire - please check immediately and evacuate if necessary."
                    : $"Smoke alarm in {locationPart} has cleared. The area appears safe now.",

                "waterleak" => value >= 1
                    ? $"Water leak detected in {locationPart}! Please check for flooding or pipe damage immediately."
                    : $"Water leak sensor in {locationPart} is back to normal. No more water detected.",

                "door" => value >= 1
                    ? $"A door or window in {locationPart} was just opened."
                    : $"A door or window in {locationPart} was just closed.",

                "temperature" => $"The temperature in {locationPart} has reached {value:F1}°C, which is outside your set limits.",

                "humidity" => $"The humidity level in {locationPart} is now {value:F1}%, which is outside your comfort range.",

                "co2" => $"Air quality warning in {locationPart}! CO2 level is at {value:F0} ppm. Consider opening windows for fresh air.",

                "light" => $"Light level in {locationPart} changed to {value:F0} lux.",

                "distance" => $"Something was detected by {locationPart} at {value:F1}cm distance.",

                _ => $"Alert from {deviceName ?? ruleName}: A sensor reading of {value:F1} triggered this notification."
            };
        }

        private static string DetectSensorType(string? sensorType, string? deviceName)
        {
            // If SensorType is already set, use it
            if (!string.IsNullOrEmpty(sensorType))
            {
                var type = sensorType.ToLower();
                // Normalize common variations
                if (type.Contains("water") || type.Contains("leak") || type.Contains("flood"))
                    return "waterleak";
                if (type.Contains("temp") || type.Contains("sıcaklık"))
                    return "temperature";
                if (type.Contains("co2") || type.Contains("carbon"))
                    return "co2";
                return type;
            }

            // Try to detect from device name
            if (string.IsNullOrEmpty(deviceName))
                return "unknown";

            var nameLower = deviceName.ToLower();

            if (nameLower.Contains("motion") || nameLower.Contains("pir") || nameLower.Contains("hareket"))
                return "motion";
            if (nameLower.Contains("smoke") || nameLower.Contains("fire") || nameLower.Contains("duman") || nameLower.Contains("yangın"))
                return "smoke";
            if (nameLower.Contains("water") || nameLower.Contains("leak") || nameLower.Contains("flood") || nameLower.Contains("su"))
                return "waterleak";
            if (nameLower.Contains("door") || nameLower.Contains("window") || nameLower.Contains("contact") || nameLower.Contains("kapı") || nameLower.Contains("pencere"))
                return "door";
            if (nameLower.Contains("temp") || nameLower.Contains("sıcaklık"))
                return "temperature";
            if (nameLower.Contains("humid") || nameLower.Contains("nem"))
                return "humidity";
            if (nameLower.Contains("co2") || nameLower.Contains("carbon"))
                return "co2";
            if (nameLower.Contains("light") || nameLower.Contains("lux") || nameLower.Contains("ışık"))
                return "light";
            if (nameLower.Contains("distance") || nameLower.Contains("ultrasonic") || nameLower.Contains("mesafe"))
                return "distance";

            return "unknown";
        }

        public static string ForJump(string? sensorType, string deviceName, string? room, double lastValue, double currentValue, double jump)
        {
            var location = !string.IsNullOrEmpty(room) ? $" in {room}" : "";
            var direction = currentValue > lastValue ? "increased" : "decreased";

            return sensorType?.ToLower() switch
            {
                "temperature" or "temp" => $"Unusual temperature change{location}: {direction} by {jump:F1}°C (now {currentValue:F1}°C).",
                "humidity" => $"Unusual humidity change{location}: {direction} by {jump:F1}% (now {currentValue:F1}%).",
                "co2" or "carbondioxide" => $"Unusual CO2 level change{location}: {direction} by {jump:F0} ppm (now {currentValue:F0} ppm).",
                "light" or "lux" => $"Unusual light level change{location}: {direction} by {jump:F0} lux (now {currentValue:F0} lux).",
                "distance" => $"Unusual distance reading{location}: {direction} by {jump:F1}cm (now {currentValue:F1}cm).",
                _ => $"Unusual sensor reading from {deviceName}{location}: value changed by {jump:F2}."
            };
        }
    }
}
