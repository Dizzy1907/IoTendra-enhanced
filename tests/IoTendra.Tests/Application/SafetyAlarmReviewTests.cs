using System.Diagnostics;
using System.Text.Json;
using IoTendra.Api.Hubs;
using IoTendra.Api.Services;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Features.Readings;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Features.Readings;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using IoTendra.Infrastructure.Persistence.Mongo;
using FluentAssertions;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using MongoDB.Driver;
using Moq;

namespace IoTendra.Tests.Application
{
    /// <summary>One test per finding of the smoke and leak review.</summary>
    public class SafetyAlarmReviewTests
    {
        private static readonly DateTime T = new(2026, 12, 1, 12, 0, 0, DateTimeKind.Utc);

        [Fact]
        public void A_failed_alarm_is_tried_again_soon_but_not_on_every_reading()
        {
            var throttle = new SafetyAlarmThrottle();
            var id = Guid.NewGuid();
            throttle.ShouldRaise(id, true, T).Should().BeTrue();
            throttle.Failed(id, T);

            throttle.ShouldRaise(id, true, T.AddSeconds(2)).Should().BeFalse();
            throttle.ShouldRaise(id, true, T.AddSeconds(30)).Should().BeTrue();
        }

        [Fact]
        public void Email_and_text_go_out_for_a_new_event_and_then_at_most_every_30_minutes()
        {
            var throttle = new SafetyAlarmThrottle();
            var id = Guid.NewGuid();
            throttle.ShouldRaise(id, true, T).Should().BeTrue();
            throttle.FullAlertDue(id, T).Should().BeTrue("a new event");

            for (var minutes = 5; minutes < 30; minutes += 5)
            {
                throttle.ShouldRaise(id, true, T.AddMinutes(minutes)).Should().BeTrue("popup and buzzer keep repeating");
                throttle.FullAlertDue(id, T.AddMinutes(minutes)).Should().BeFalse("but not email and text");
            }
            throttle.ShouldRaise(id, true, T.AddMinutes(30)).Should().BeTrue();
            throttle.FullAlertDue(id, T.AddMinutes(30)).Should().BeTrue();

            throttle.ShouldRaise(id, false, T.AddMinutes(31));
            throttle.ShouldRaise(id, true, T.AddMinutes(33)).Should().BeTrue();
            throttle.FullAlertDue(id, T.AddMinutes(33)).Should().BeTrue("after a clear it is a new event");
        }

        [Fact]
        public void A_failed_alarm_is_sent_in_full_when_it_is_retried()
        {
            var throttle = new SafetyAlarmThrottle();
            var id = Guid.NewGuid();
            throttle.ShouldRaise(id, true, T);
            throttle.FullAlertDue(id, T).Should().BeTrue();
            throttle.Failed(id, T);

            throttle.ShouldRaise(id, true, T.AddSeconds(30)).Should().BeTrue();
            throttle.FullAlertDue(id, T.AddSeconds(30)).Should().BeTrue("nobody heard it the first time");
        }

        [Fact]
        public async Task A_repeat_alarm_pops_up_live_but_adds_nothing_to_the_notification_list()
        {
            using var connection = new SqliteConnection("Data Source=:memory:");
            connection.Open();
            using var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(connection).Options);
            db.Database.EnsureCreated();
            var role = new Role("Admin", RoleType.Admin, "admin");
            var user = new User("parent", "parent@example.com", role.Id);
            user.SetPassword("hash");
            db.Roles.Add(role);
            db.Users.Add(user);
            db.SaveChanges();
            var clients = new Mock<IHubClients>();
            var proxy = new Mock<IClientProxy>();
            clients.Setup(c => c.Users(It.IsAny<IReadOnlyList<string>>())).Returns(proxy.Object);
            var hub = new Mock<IHubContext<IotHub>>();
            hub.SetupGet(h => h.Clients).Returns(clients.Object);
            var service = new SignalRNotificationService(hub.Object, Mock.Of<IAuditLogRepository>(), db);
            var device = new Device("Detector", "s", "t", DeviceType.Sensor, sensorType: "Smoke");

            await service.SendSafetyAlarm("Smoke alarm", "first", device, true);
            await service.SendSafetyAlarm("Smoke alarm", "again", device, false);

            db.Notifications.Select(n => n.Message).Should().Equal("first");
            proxy.Verify(p => p.SendCoreAsync("ReceiveAlarm", It.IsAny<object?[]>(), It.IsAny<CancellationToken>()), Times.Exactly(2));
        }

        [Fact]
        public async Task One_reading_that_fails_does_not_stop_the_smoke_reading_in_the_same_message()
        {
            var sent = new List<string>();
            var failures = new List<string>();
            var message = new List<CreateReadingCommand>
            {
                new() { DeviceName = "Node", Value = 0, SafetyKind = "Smoke" },
                new() { DeviceName = "Node", Value = 22 },
                new() { DeviceName = "Node", Value = 500 },
            };

            await ReadingBatch.SendAllAsync(message,
                c => c.Value == 22 ? throw new InvalidOperationException("database is locked") : Task.FromResult(Guid.NewGuid()).ContinueWith(t => { sent.Add($"{c.Value}"); return t.Result; }),
                (c, ex) => failures.Add($"{c.Value}: {ex.Message}"));

            sent.Should().Equal("500", "0"); // other readings first, smoke last, the failure skipped
            failures.Should().Equal("22: database is locked");
        }

        [Fact]
        public void A_quick_test_does_not_block_a_real_alarm_two_minutes_later()
        {
            var throttle = new SafetyAlarmThrottle();
            var id = Guid.NewGuid();
            throttle.ShouldRaise(id, true, T).Should().BeTrue();
            throttle.ShouldRaise(id, false, T.AddSeconds(30)); // the only "clear" the board sends

            throttle.ShouldRaise(id, true, T.AddMinutes(2)).Should().BeTrue();
        }

        [Fact]
        public async Task A_safety_alarm_reaches_a_child_whatever_the_device_is_set_as_and_a_stuck_log_does_not_hold_it()
        {
            using var connection = new SqliteConnection("Data Source=:memory:");
            connection.Open();
            using var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(connection).Options);
            db.Database.EnsureCreated();
            var role = new Role("Child", RoleType.Child, "child");
            var child = new User("kid", "kid@example.com", role.Id);
            child.SetPassword("hash");
            db.Roles.Add(role);
            db.Users.Add(child);
            db.SaveChanges();
            var clients = new Mock<IHubClients>();
            clients.Setup(c => c.Users(It.IsAny<IReadOnlyList<string>>())).Returns(Mock.Of<IClientProxy>());
            var hub = new Mock<IHubContext<IotHub>>();
            hub.SetupGet(h => h.Clients).Returns(clients.Object);
            var log = new Mock<IAuditLogRepository>();
            log.Setup(l => l.InsertAsync(It.IsAny<AuditLog>(), It.IsAny<CancellationToken>())).Returns(new TaskCompletionSource().Task);
            var notDeclaredAsSafety = new Device("Hall PIR", "s", "t", DeviceType.Sensor, sensorType: "Motion");

            await new SignalRNotificationService(hub.Object, log.Object, db)
                .SendSafetyAlarm("Smoke alarm", "x", notDeclaredAsSafety, true).WaitAsync(TimeSpan.FromSeconds(5));

            db.Notifications.Single().UserId.Should().Be(child.Id.ToString());
        }

        [Fact]
        public async Task With_the_readings_database_down_nothing_blocks_at_start_and_later_calls_fail_at_once()
        {
            var client = new MongoClient("mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=1000&connectTimeoutMS=1000");
            var started = Stopwatch.StartNew();
            var repository = new MongoSensorReadingRepository(client, Options.Create(new MongoDbSettings { DatabaseName = "none" }));
            started.Elapsed.Should().BeLessThan(TimeSpan.FromMilliseconds(500), "creating it must not connect");

            var reading = new SensorReading(Guid.NewGuid(), 1, "bool");
            await FluentActions.Awaiting(() => repository.InsertAsync(reading)).Should().ThrowAsync<Exception>();

            var second = Stopwatch.StartNew();
            await FluentActions.Awaiting(() => repository.InsertAsync(reading)).Should().ThrowAsync<Exception>();
            second.Elapsed.Should().BeLessThan(TimeSpan.FromMilliseconds(200), "one dead database must not slow every message");

            // The rule engine also reads on every message.
            var reads = Stopwatch.StartNew();
            await FluentActions.Awaiting(() => repository.GetLatestByDeviceAsync(Guid.NewGuid())).Should().ThrowAsync<Exception>();
            await FluentActions.Awaiting(() => repository.GetByDeviceAsync(Guid.NewGuid(), 2)).Should().ThrowAsync<Exception>();
            reads.Elapsed.Should().BeLessThan(TimeSpan.FromMilliseconds(200));
        }

        [Fact]
        public void A_web_request_cannot_set_the_safety_label() =>
            JsonSerializer.Deserialize<CreateReadingCommand>("{\"SafetyKind\":\"Smoke\",\"safetyKind\":\"Leak\"}",
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!.SafetyKind.Should().BeNull();
    }
}
