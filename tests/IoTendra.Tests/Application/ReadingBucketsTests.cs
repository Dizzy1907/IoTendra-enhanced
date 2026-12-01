using IoTendra.Application.Common;
using FluentAssertions;

namespace IoTendra.Tests.Application
{
    public class ReadingBucketsTests
    {
        [Fact]
        public void Groups_by_time_slot_and_keeps_true_low_and_high()
        {
            var start = new DateTime(2026, 11, 30, 12, 0, 0, DateTimeKind.Utc);
            var result = ReadingBuckets.Group(new[]
            {
                (start.AddMinutes(6), 30d, "C"),
                (start.AddMinutes(1), 10d, "C"),
                (start.AddMinutes(2), 20d, "C"),
            }, TimeSpan.FromMinutes(5));

            result.Should().Equal(
                new ReadingBucket(start, 15, 10, 20, "C"),
                new ReadingBucket(start.AddMinutes(5), 30, 30, 30, "C"));
        }
    }
}
