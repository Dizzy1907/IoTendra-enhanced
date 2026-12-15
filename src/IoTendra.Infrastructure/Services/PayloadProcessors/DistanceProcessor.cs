using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public class DistanceProcessor : ISensorPayloadProcessor
    {
        public string SensorDataKey => "distance";
        public string Unit => "cm";

        public bool TryProcess(JsonElement sensorData, string deviceName, [NotNullWhen(true)] out CreateReadingCommand? command)
        {
            command = null;
            if (sensorData.TryGetAnyCase(SensorDataKey, out var property))
            {
                if (property.ValueKind != JsonValueKind.Number)
                    return false;

                double value = property.GetDouble();
                
                // Skip invalid readings (out of range)
                if (value < 0)
                    return false;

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
