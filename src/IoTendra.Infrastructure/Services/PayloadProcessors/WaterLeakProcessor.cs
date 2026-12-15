using System.Diagnostics.CodeAnalysis;
// src/IoTendra.Infrastructure/Services/PayloadProcessors/WaterLeakProcessor.cs
using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public class WaterLeakProcessor : ISensorPayloadProcessor
    {
        public string SensorDataKey => "WaterLeak";
        public string Unit => "detected";

        public bool TryProcess(JsonElement sensorData, string deviceName, [NotNullWhen(true)] out CreateReadingCommand? command)
        {
            command = null;
            if (sensorData.TryGetAnyCase(SensorDataKey, out var property))
            {
                double value = 0;
                if (property.ValueKind == JsonValueKind.True) value = 1; // Leak detected
                else if (property.ValueKind == JsonValueKind.False) value = 0; // No leak
                else if (property.ValueKind == JsonValueKind.Number) value = property.GetDouble();
                else return false;

                command = new CreateReadingCommand
                {
                    DeviceName = deviceName,
                    Value = value,
                    Unit = this.Unit,
                    SafetyKind = "Leak"
                };
                return true;
            }
            return false;
        }
    }
}
