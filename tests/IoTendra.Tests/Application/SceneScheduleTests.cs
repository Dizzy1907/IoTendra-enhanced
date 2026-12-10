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

        [Theory]
        [InlineData(29, 5, 0, 30, 10, 0, false)]  // the server was off at 08:00; it does not run the scene at 13:00
        [InlineData(28, 5, 0, 30, 5, 0, true)]    // a missed day does not stop the next one
        [InlineData(0, 0, 0, 30, 9, 0, false)]    // a new scene whose time passed earlier today
        [InlineData(0, 0, 0, 30, 5, 2, true)]     // a new scene two minutes after its time
        public void A_scene_runs_only_close_to_its_time(int lastDay, int lastHour, int lastMinute, int day, int hour, int minute, bool due)
        {
            DateTime? lastRun = lastDay == 0 ? null : Utc(lastDay, lastHour, lastMinute);
            SceneSchedulerService.IsDue(CrontabSchedule.Parse("0 8 * * *"), lastRun, Utc(day, hour, minute), Home).Should().Be(due);
        }
    }
}
