using System.Diagnostics.CodeAnalysis;
// src/IoTendra.Infrastructure/Services/PayloadProcessors/TemperatureProcessor.cs
using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public class TemperatureProcessor : ISensorPayloadProcessor
    {
        public string SensorDataKey => "temperature";
        public string Unit => "°C";

        public bool TryProcess(JsonElement sensorData, string deviceName, [NotNullWhen(true)] out CreateReadingCommand? command)
        {
            command = null;
            if (sensorData.TryGetAnyCase(SensorDataKey, out var property) && property.ValueKind == JsonValueKind.Number && property.TryGetDouble(out var value))
            {
                command = new CreateReadingCommand
                {
                    DeviceName = deviceName,
                    Value = value,
                    Unit = this.Unit
                };
                return true;
            }
            return false;
        }
    }
}
