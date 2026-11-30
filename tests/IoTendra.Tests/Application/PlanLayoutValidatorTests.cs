using IoTendra.Application.Common.PlanLayout;
using FluentAssertions;

namespace IoTendra.Tests.Application
{
    public class PlanLayoutValidatorTests
    {
        private static RoomPlacement R(int x, int y, int w, int h) => new(Guid.NewGuid(), x, y, w, h);

        [Fact]
        public void Accepts_default_layout()
        {
            var rooms = new[]
            {
                R(0, 0, 4, 3), R(4, 0, 4, 3), R(8, 0, 4, 3),
                R(0, 3, 6, 2), R(6, 3, 6, 2),
                R(0, 5, 6, 3), R(6, 5, 6, 3)
            };
            PlanLayoutValidator.Validate(rooms).Should().BeNull();
        }

        [Fact]
        public void Rejects_out_of_bounds()
        {
            PlanLayoutValidator.Validate(new[] { R(10, 0, 4, 3) }).Should().Contain("outside");
        }

        [Fact]
        public void Rejects_zero_size()
        {
            PlanLayoutValidator.Validate(new[] { R(0, 0, 0, 3) }).Should().NotBeNull();
        }

        [Fact]
        public void Rejects_overlap()
        {
            PlanLayoutValidator.Validate(new[] { R(0, 0, 4, 3), R(3, 2, 4, 3) }).Should().Contain("overlap");
        }

        [Fact]
        public void Allows_touching_edges()
        {
            PlanLayoutValidator.Validate(new[] { R(0, 0, 4, 3), R(4, 0, 4, 3) }).Should().BeNull();
        }
    }
}
