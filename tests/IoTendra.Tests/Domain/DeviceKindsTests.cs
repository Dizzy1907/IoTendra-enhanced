using IoTendra.Domain.Constants;
using IoTendra.Domain.Entities;
using FluentAssertions;

namespace IoTendra.Tests.Domain
{
    public class DeviceKindsTests
    {
        [Theory]
        [InlineData("Kids Room", "kids-room/light/1")]
        [InlineData("Çocuk Odası", "cocuk-odasi/light/1")]
        [InlineData("  Living #2 + /Den ", "living-2-den/light/1")]
        [InlineData("🏠", "room/light/1")]
        public void Address_is_safe_for_mqtt(string room, string expected) =>
            DeviceKinds.NewAddress(room, "Light", Array.Empty<string>()).Should().Be(expected);

        [Fact]
        public void Address_takes_the_next_free_number() =>
            DeviceKinds.NewAddress("Hall", "Door", new[] { "hall/door/1", "home/commands/hall/door/2" }).Should().Be("hall/door/3");

        [Theory]
        [InlineData(DeviceType.Actuator, "Door", true)]
        [InlineData(DeviceType.Actuator, "Motion", false)]
        [InlineData(DeviceType.Sensor, "Leak", true)]
        [InlineData(DeviceType.Sensor, "Door", false)]
        [InlineData(DeviceType.Sensor, null, false)]
        public void Kind_must_fit_the_device_type(DeviceType type, string? kind, bool valid) =>
            DeviceKinds.IsValid(type, kind).Should().Be(valid);
    }
}
