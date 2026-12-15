using System.Text.Json.Serialization;
using MediatR;
using System;

namespace IoTendra.Application.Features.Readings.Commands
{
    // A reading from the API or MQTT; handling it returns the ID of the stored record.
    public class CreateReadingCommand : IRequest<Guid>
    {
        public string DeviceName { get; set; } = string.Empty;
        public double Value { get; set; }
        public string Unit { get; set; } = string.Empty;
        /// <summary>"Smoke" or "Leak" for readings that must always alarm; null for everything else.</summary>
        [JsonIgnore] // set only by the board-message readers
        public string? SafetyKind { get; set; }
    }
}