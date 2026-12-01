using IoTendra.Infrastructure.Services;
using FluentAssertions;
using NCrontab;

namespace IoTendra.Tests.Application
{
    public class SceneScheduleTests
    {
        private static readonly TimeZoneInfo Home = TimeZoneInfo.FindSystemTimeZoneById("Europe/Istanbul");

        private static DateTime Utc(int day, int hour, int minute) => new(2026, 11, day, hour, minute, 0, DateTimeKind.Utc);

        [Theory]
        [InlineData(4, 59, false)]
        [InlineData(5, 0, true)]
        public void Eight_oclock_means_eight_at_home(int hourUtc, int minute, bool due)
        {
            // Ran yesterday at 08:00 home time (05:00 UTC). SQLite returns it without a kind.
            var lastRun = DateTime.SpecifyKind(Utc(29, 5, 0), DateTimeKind.Unspecified);
            SceneSchedulerService.IsDue(CrontabSchedule.Parse("0 8 * * *"), lastRun, Utc(30, hourUtc, minute), Home)
                .Should().Be(due);
        }
    }
}
