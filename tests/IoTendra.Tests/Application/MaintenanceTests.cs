using System.Collections.Concurrent;
using FluentAssertions;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Features.Readings;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace IoTendra.Tests.Application
{
    public class MaintenanceTests : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ApplicationDbContext _db;

        public MaintenanceTests()
        {
            _connection.Open();
            _db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(_connection).Options);
            _db.Database.EnsureCreated();
        }

        public void Dispose() { _db.Dispose(); _connection.Dispose(); }

        [Fact]
        public async Task Notifications_older_than_90_days_are_deleted()
        {
            var now = DateTime.UtcNow;
            foreach (var days in new[] { 1, 91 })
                _db.Notifications.Add(new Notification { Id = days.ToString(), UserId = "u", Title = "t", Message = "m", Type = "alert", CreatedAt = now.AddDays(-days) });
            await _db.SaveChangesAsync();

            await IoTendra.Infrastructure.Services.DataMaintenanceService.DeleteOldNotificationsAsync(_db, now, default);

            _db.Notifications.AsNoTracking().Select(n => n.Id).Should().Equal("1");
        }

        [Fact]
        public async Task A_silent_sensor_is_reported_once_and_again_after_it_has_been_back()
        {
            var sensor = new Device("Hall PIR", "s", "home/Hall PIR", DeviceType.Sensor);
            sensor.UpdateLastSeen();
            _db.Devices.Add(sensor);
            _db.AutomationRules.Add(AutomationRule.CreateHealthCheckRule("Hall PIR", 5));
            await _db.SaveChangesAsync();
            var notifier = new Mock<INotificationService>();
            var reported = new ConcurrentDictionary<Guid, DateTime>();
            var now = DateTime.UtcNow;

            (await OfflineSensors.CheckAsync(_db, notifier.Object, reported, now.AddMinutes(3), default)).Should().Be(0);
            (await OfflineSensors.CheckAsync(_db, notifier.Object, reported, now.AddMinutes(10), default)).Should().Be(1);
            (await OfflineSensors.CheckAsync(_db, notifier.Object, reported, now.AddMinutes(11), default)).Should().Be(0, "one alert per outage");

            sensor.UpdateLastSeen(); // it is back
            await _db.SaveChangesAsync();
            await OfflineSensors.CheckAsync(_db, notifier.Object, reported, DateTime.UtcNow.AddMinutes(1), default);
            (await OfflineSensors.CheckAsync(_db, notifier.Object, reported, DateTime.UtcNow.AddMinutes(10), default)).Should().Be(1);

            notifier.Verify(n => n.SendAlarm("Sensor offline", It.IsAny<string>(), It.IsAny<Device>()), Times.Exactly(2));
        }

        [Fact]
        public async Task An_old_rule_can_still_be_switched_off_but_a_changed_condition_is_checked()
        {
            var rule = new AutomationRule("old", "Hall PIR", "Value < 0 OR Value > 100", "SystemAlert", "sensor_anomaly"); // made by an older server
            _db.AutomationRules.Add(rule);
            await _db.SaveChangesAsync();
            var handler = new IoTendra.Application.Features.Rules.Commands.UpdateRule.UpdateRuleCommandHandler(_db, Mock.Of<IAuditLogRepository>(), Mock.Of<IoTendra.Application.Interfaces.ICurrentUserService>());
            IoTendra.Application.DTOs.UpdateRuleCommandDto Same() => new()
            {
                Name = rule.Name, TriggerDevice = rule.TriggerDevice, Condition = rule.Condition, ActionDevice = rule.ActionDevice,
                Action = rule.Action, ActionParameters = rule.ActionParameters, IsActive = false
            };

            (await handler.Handle(new IoTendra.Application.Features.Rules.Commands.UpdateRule.UpdateRuleCommand(rule.Id, Same()), default)).Should().BeTrue();

            var changed = Same();
            changed.Condition = "Value > 1 || System.Environment.Exit(1) == 0";
            await FluentActions.Awaiting(() => handler.Handle(new IoTendra.Application.Features.Rules.Commands.UpdateRule.UpdateRuleCommand(rule.Id, changed), default))
                .Should().ThrowAsync<IoTendra.Application.Common.Exceptions.ValidationException>();
        }

        [Fact]
        public async Task A_silent_smoke_detector_is_also_sent_to_everyone_by_email_and_text_but_a_motion_sensor_is_not()
        {
            foreach (var (name, kind) in new[] { ("Kitchen smoke", "Smoke"), ("Hall PIR", "Motion") })
            {
                var sensor = new Device(name, "serial-" + name, "home/" + name, DeviceType.Sensor, sensorType: kind);
                sensor.UpdateLastSeen();
                _db.Devices.Add(sensor);
                _db.AutomationRules.Add(AutomationRule.CreateHealthCheckRule(name, 5));
            }
            await _db.SaveChangesAsync();
            var told = new List<string>();

            await OfflineSensors.CheckAsync(_db, Mock.Of<INotificationService>(), new ConcurrentDictionary<Guid, DateTime>(), DateTime.UtcNow.AddMinutes(10), default,
                (device, message) => { told.Add(device.Name); return Task.CompletedTask; });

            told.Should().Equal("Kitchen smoke");
        }

        [Fact]
        public async Task Names_the_server_heard_but_were_not_added_are_listed_until_they_are_added()
        {
            UnknownDevices.Record("Garage Smoke", DateTime.UtcNow);
            UnknownDevices.Record(new string('x', 61), DateTime.UtcNow); // too long to be a real board name
            _db.Devices.Add(new Device("Hall PIR", "s", "home/Hall PIR", DeviceType.Sensor));
            UnknownDevices.Record("HALL pir", DateTime.UtcNow); // added, whatever the capital letters
            await _db.SaveChangesAsync();

            var heard = await UnknownDevices.NotAddedAsync(_db, DateTime.UtcNow, default);

            heard.Should().Contain("Garage Smoke").And.NotContain("HALL pir").And.NotContain(n => n.Length > 60);
        }

        [Fact]
        public void The_list_of_unknown_names_cannot_grow_past_fifty()
        {
            for (var i = 0; i < 80; i++) UnknownDevices.Record("made up " + i, DateTime.UtcNow.AddSeconds(i));

            UnknownDevices.Recent(DateTime.UtcNow.AddMinutes(5)).Count.Should().BeLessOrEqualTo(50);
        }

        [Fact]
        public async Task A_sensor_that_was_never_seen_is_not_reported()
        {
            _db.Devices.Add(new Device("New PIR", "s", "home/New PIR", DeviceType.Sensor));
            _db.AutomationRules.Add(AutomationRule.CreateHealthCheckRule("New PIR", 5));
            await _db.SaveChangesAsync();

            (await OfflineSensors.CheckAsync(_db, Mock.Of<INotificationService>(), new ConcurrentDictionary<Guid, DateTime>(), DateTime.UtcNow.AddHours(1), default)).Should().Be(0);
        }
    }
}
