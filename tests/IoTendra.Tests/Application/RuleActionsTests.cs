using IoTendra.Application.Common.Services;
using FluentAssertions;

namespace IoTendra.Tests.Application
{
    public class RuleActionsTests
    {
        [Theory]
        [InlineData("TurnOn", true)]
        [InlineData("turn_on", true)]
        [InlineData("TurnOff", false)]
        [InlineData("off", false)]
        [InlineData("SystemAlert", null)]
        [InlineData("sensor_offline", null)]
        public void Reads_the_stored_action(string action, bool? expected) => RuleActions.Wanted(action).Should().Be(expected);

        [Theory]
        [InlineData(31, null, true)]
        [InlineData(31, 20d, true)]
        [InlineData(32, 31d, false)]
        [InlineData(20, 31d, false)]
        public void Fires_only_when_the_condition_becomes_true(double current, double? previous, bool expected) =>
            RuleActions.JustBecameTrue(v => v > 30, current, previous).Should().Be(expected);
    }
}
