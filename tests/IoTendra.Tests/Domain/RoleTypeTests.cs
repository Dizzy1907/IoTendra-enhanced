using IoTendra.Domain.Entities;
using FluentAssertions;

namespace IoTendra.Tests.Domain
{
    public class RoleTypeTests
    {
        [Fact]
        public void RoleType_values_are_stable()
        {
            ((int)RoleType.Admin).Should().Be(0);
            ((int)RoleType.Adult).Should().Be(2);
            ((int)RoleType.Child).Should().Be(3);
            Enum.GetNames<RoleType>().Should().NotContain("HomeOwner");
        }
    }
}
