using System.Diagnostics.CodeAnalysis;
// src/IoTendra.Application/Common/Interfaces/ISensorPayloadProcessor.cs
using System.Text.Json;
using IoTendra.Application.Features.Readings.Commands;

namespace IoTendra.Application.Common.Interfaces
{
    public interface ISensorPayloadProcessor
    {
        string SensorDataKey { get; }
        string Unit { get; }
        bool TryProcess(JsonElement sensorData, string deviceName, [NotNullWhen(true)] out CreateReadingCommand? command);
    }
}
