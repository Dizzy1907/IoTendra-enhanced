using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public class SmokeProcessor : ISensorPayloadProcessor
    {
        public string SensorDataKey => "Smoke";
        public string Unit => "bool";

        public bool TryProcess(JsonElement sensorData, string deviceName, [NotNullWhen(true)] out CreateReadingCommand? command)
        {
            command = null;
            if (sensorData.TryGetAnyCase(SensorDataKey, out var property))
            {
                double value = 0;
                if (property.ValueKind == JsonValueKind.True) value = 1;
                else if (property.ValueKind == JsonValueKind.False) value = 0;
                else if (property.ValueKind == JsonValueKind.Number) value = property.GetDouble();
                else return false;

                command = new CreateReadingCommand
                {
                    DeviceName = deviceName,
                    Value = value,
                    Unit = this.Unit,
                    SafetyKind = "Smoke"
                };
                return true;
            }
            return false;
        }
    }
}