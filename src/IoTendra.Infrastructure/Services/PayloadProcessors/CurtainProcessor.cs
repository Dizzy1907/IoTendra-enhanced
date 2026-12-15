using System.Diagnostics.CodeAnalysis;
// src/IoTendra.Infrastructure/Services/PayloadProcessors/CurtainProcessor.cs
using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Infrastructure.Services.PayloadProcessors
{
    public class CurtainProcessor : ISensorPayloadProcessor
    {
        public string SensorDataKey => "Curtain";
        public string Unit => "%";

        public bool TryProcess(JsonElement sensorData, string deviceName, [NotNullWhen(true)] out CreateReadingCommand? command)
        {
            command = null;
            if (sensorData.TryGetAnyCase(SensorDataKey, out var property))
            {
                double value = 0;
                if (property.ValueKind == JsonValueKind.Number) 
                    value = property.GetDouble(); // 0-100% position
                else if (property.ValueKind == JsonValueKind.String)
                {
                    var strVal = property.GetString()?.ToLower();
                    if (strVal == "open" || strVal == "açık") value = 100;
                    else if (strVal == "closed" || strVal == "kapalı") value = 0;
                    else return false;
                }
                else return false;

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
