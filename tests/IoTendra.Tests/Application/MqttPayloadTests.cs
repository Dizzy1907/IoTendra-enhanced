using FluentAssertions;
using IoTendra.Infrastructure.Services;
using Xunit;

namespace IoTendra.Tests.Application
{
    public class MqttPayloadTests
    {
        [Theory]
        [InlineData("{\"State\":\"ON\",\"CommandId\":\"abc\"}", true, "abc")]
        [InlineData("{\"state\":\"off\"}", false, null)]
        public void Reads_a_good_report(string json, bool on, string? id)
        {
            MqttPayload.TryParseStateReport(json, out var o, out var c).Should().BeTrue();
            o.Should().Be(on);
            c.Should().Be(id);
        }

        [Theory]
        [InlineData("not json")]
        [InlineData("[]")]
        [InlineData("{}")]
        [InlineData("{\"State\":\"MAYBE\"}")]
        [InlineData("{\"State\":5}")]
        public void Ignores_bad_reports(string json) =>
            MqttPayload.TryParseStateReport(json, out _, out _).Should().BeFalse();
    }
}
