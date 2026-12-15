using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public class CO2Processor : ISensorPayloadProcessor
    {
        public string SensorDataKey => "CO2";
        public string Unit => "ppm";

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