using IoTendra.Domain.Entities;
using FluentAssertions;

namespace IoTendra.Tests.Domain
{
    public class DeviceTests
    {
        [Fact]
        public void Device_Should_Be_Created_With_Valid_Properties()
        {
            // Arrange & Act
            var device = new Device("TestDevice", "SN001", "home/sensors/temp", DeviceType.Sensor);

            // Assert
            device.Name.Should().Be("TestDevice");
            device.Type.Should().Be(DeviceType.Sensor);
            device.IsActive.Should().BeTrue();
        }

        [Fact]
        public void Device_Should_Update_LastSeen_When_UpdateLastSeen_Called()
        {
            // Arrange
            var device = new Device("TestDevice", "SN002", "home/sensors/test", DeviceType.Sensor);

            // Act
            device.UpdateLastSeen();

            // Assert
            device.LastSeen.Should().NotBeNull();
            device.IsActive.Should().BeTrue();
        }
    }
}
