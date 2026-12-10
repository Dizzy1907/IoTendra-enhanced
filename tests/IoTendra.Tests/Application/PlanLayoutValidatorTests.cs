using IoTendra.Application.Common.PlanLayout;
using FluentAssertions;

namespace IoTendra.Tests.Application
{
    public class PlanLayoutValidatorTests
    {
        private static RoomPlacement R(int x, int y, int w, int h) => new(Guid.NewGuid(), x, y, w, h);

        private static RoomPlacement S(int x, int y, int w, int h, string cells) => new(Guid.NewGuid(), x, y, w, h, cells);

        [Fact]
        public void An_L_shaped_room_leaves_its_notch_to_another_room()
        {
            PlanLayoutValidator.Validate(new[] { S(0, 0, 2, 2, "1110"), R(1, 1, 1, 1) }).Should().BeNull();
            PlanLayoutValidator.Validate(new[] { S(0, 0, 2, 2, "1110"), R(0, 1, 1, 1) }).Should().Contain("overlap");
        }

        [Theory]
        [InlineData("111")]      // wrong length
        [InlineData("11x0")]     // not 0 and 1
        [InlineData("1001")]     // two pieces that only touch at a corner
        [InlineData("1100")]     // box larger than the shape
        public void Rejects_a_bad_shape(string cells)
        {
            PlanLayoutValidator.Validate(new[] { S(0, 0, 2, 2, cells) }).Should().NotBeNull();
        }

        [Fact]
        public void Accepts_default_layout()
        {
            var rooms = new[]
            {
                R(0, 0, 4, 3), R(4, 0, 4, 3), R(8, 0, 4, 4),
                R(0, 3, 8, 2), R(0, 5, 4, 3), R(4, 5, 4, 3), R(8, 4, 4, 4)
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
            PlanLayoutValidator.Validate(new[] { R(0, 0, 0, 3) }).Should().Contain("at least 1");
        }

        [Fact]
        public void Rejects_negative_origin()
        {
            PlanLayoutValidator.Validate(new[] { R(-1, 0, 2, 2) }).Should().Contain("outside");
            PlanLayoutValidator.Validate(new[] { R(0, -1, 2, 2) }).Should().Contain("outside");
        }

        [Fact]
        public void Rejects_bottom_out_of_bounds()
        {
            PlanLayoutValidator.Validate(new[] { R(0, 6, 2, 3) }).Should().Contain("outside");
        }

        [Fact]
        public void Rejects_integer_overflow()
        {
            PlanLayoutValidator.Validate(new[] { R(int.MaxValue, 0, 2, 2) }).Should().Contain("outside");
            PlanLayoutValidator.Validate(new[] { R(0, int.MaxValue, 2, 2) }).Should().Contain("outside");
        }

        [Fact]
        public void Rejects_duplicate_ids()
        {
            var id = Guid.NewGuid();
            PlanLayoutValidator.Validate(new[] { new RoomPlacement(id, 0, 0, 2, 2), new RoomPlacement(id, 5, 5, 2, 2) })
                .Should().Contain("more than once");
        }

        [Fact]
        public void Rejects_overlap_with_unchanged_persisted_room()
        {
            // merged layout = body room + a persisted room not in the body
            var body = R(0, 0, 4, 3);
            var persisted = R(3, 2, 4, 3);
            PlanLayoutValidator.Validate(new[] { body, persisted }).Should().Contain("overlap");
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
