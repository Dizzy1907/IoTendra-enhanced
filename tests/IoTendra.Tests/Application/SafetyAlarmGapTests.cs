using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Infrastructure.Services.PayloadProcessors;
using FluentAssertions;

namespace IoTendra.Tests.Application
{
    public class PayloadKeyCaseTests
    {
        private static readonly ISensorPayloadProcessor[] All =
        {
            new CO2Processor(), new CurtainProcessor(), new DistanceProcessor(), new DoorProcessor(), new HumidityProcessor(),
            new LightProcessor(), new MotionProcessor(), new SmokeProcessor(), new TemperatureProcessor(), new WaterLeakProcessor()
        };

        [Fact]
        public void Every_sensor_key_is_accepted_in_any_capitals()
        {
            foreach (var processor in All)
            foreach (var key in new[] { processor.SensorDataKey, processor.SensorDataKey.ToLowerInvariant(), processor.SensorDataKey.ToUpperInvariant() })
            {
                var data = JsonDocument.Parse($"{{\"{key}\": 1}}").RootElement;
                processor.TryProcess(data, "x", out var command).Should().BeTrue($"{processor.GetType().Name} should read \"{key}\"");
                command!.Value.Should().Be(1);
            }
        }
    }
}
