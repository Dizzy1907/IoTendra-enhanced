using System.Text.Json;
using FluentAssertions;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Infrastructure.Services.PayloadProcessors;

namespace IoTendra.Tests.Application
{
    /// <summary>Every sensor key a board can send, as the broker would deliver it.</summary>
    public class SensorProcessorTests
    {
        private static readonly ISensorPayloadProcessor[] All =
        {
            new TemperatureProcessor(), new HumidityProcessor(), new MotionProcessor(), new SmokeProcessor(),
            new WaterLeakProcessor(), new LightProcessor(), new DoorProcessor(), new CurtainProcessor(),
            new CO2Processor(), new DistanceProcessor(),
        };

        // Runs one payload through all processors, like MqttWorkerService does.
        private static List<(string unit, double value, string? safety)> Run(string json)
        {
            var root = JsonDocument.Parse(json).RootElement;
            var found = new List<(string, double, string?)>();
            foreach (var p in All)
                if (p.TryProcess(root, "Dev", out var c)) found.Add((c.Unit!, c.Value, c.SafetyKind));
            return found;
        }

        [Theory]
        [InlineData("{\"DeviceName\":\"D\",\"temperature\":23.5}", "°C", 23.5)]
        [InlineData("{\"DeviceName\":\"D\",\"humidity\":61}", "%", 61)]
        [InlineData("{\"DeviceName\":\"D\",\"motion\":true}", "bool", 1)]
        [InlineData("{\"DeviceName\":\"D\",\"motion\":false}", "bool", 0)]
        [InlineData("{\"DeviceName\":\"D\",\"lightAnalog\":420}", "lx", 420)]
        [InlineData("{\"DeviceName\":\"D\",\"Door\":true}", "bool", 1)]
        [InlineData("{\"DeviceName\":\"D\",\"Door\":0}", "bool", 0)]
        [InlineData("{\"DeviceName\":\"D\",\"Curtain\":40}", "%", 40)]
        [InlineData("{\"DeviceName\":\"D\",\"Curtain\":\"open\"}", "%", 100)]
        [InlineData("{\"DeviceName\":\"D\",\"Curtain\":\"closed\"}", "%", 0)]
        [InlineData("{\"DeviceName\":\"D\",\"CO2\":900}", "ppm", 900)]
        [InlineData("{\"DeviceName\":\"D\",\"distance\":120.5}", "cm", 120.5)]
        public void Each_sensor_gives_one_reading(string json, string unit, double value) =>
            Run(json).Should().Equal(new[] { (unit, value, (string?)null) });

        [Theory]
        [InlineData("{\"Smoke\":true}", 1, "Smoke")]
        [InlineData("{\"smoke\":1}", 1, "Smoke")]
        [InlineData("{\"SMOKE\":false}", 0, "Smoke")]
        [InlineData("{\"WaterLeak\":true}", 1, "Leak")]
        [InlineData("{\"waterleak\":false}", 0, "Leak")]
        public void Safety_sensors_carry_their_kind_in_any_case(string json, double value, string kind)
        {
            var one = Run(json).Should().ContainSingle().Subject;
            one.value.Should().Be(value);
            one.safety.Should().Be(kind);
        }

        [Fact]
        public void One_message_can_hold_several_readings()
        {
            var got = Run("{\"DeviceName\":\"D\",\"temperature\":21,\"humidity\":50,\"motion\":true,\"Smoke\":false}");
            got.Select(g => g.unit).Should().BeEquivalentTo(new[] { "°C", "%", "bool", "bool" });
        }

        [Theory]
        [InlineData("{\"temperature\":\"hot\"}")]
        [InlineData("{\"humidity\":null}")]
        [InlineData("{\"distance\":-5}")]
        [InlineData("{\"Curtain\":\"half\"}")]
        [InlineData("{\"Curtain\":true}")]
        [InlineData("{\"unknown\":1}")]
        [InlineData("{}")]
        public void Rubbish_gives_no_reading(string json) => Run(json).Should().BeEmpty();
    }
}
