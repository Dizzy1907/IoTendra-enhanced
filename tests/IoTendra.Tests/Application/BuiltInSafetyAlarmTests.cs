using System.Text.Json;
using IoTendra.Application.Common;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Features.Readings;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using IoTendra.Infrastructure.Services.PayloadProcessors;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace IoTendra.Tests.Application
{
    public class BuiltInSafetyAlarmTests : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ApplicationDbContext _db;
        private readonly Mock<INotificationService> _alerts = new();
        private readonly Mock<IMqttPublisher> _mqtt = new();
        private readonly Mock<IEmailService> _email = new();
        private readonly Mock<IDeviceCommands> _commands = new();
        private readonly Mock<ISensorReadingRepository> _readings = new();

        public BuiltInSafetyAlarmTests()
        {
            _connection.Open();
            _db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(_connection).Options);
            _db.Database.EnsureCreated();
        }

        public void Dispose()
        {
            _db.Dispose();
            _connection.Dispose();
        }

        private Task<Guid> Send(ISensorPayloadProcessor processor, string name, double value, bool register = true)
        {
            // Only devices an Admin has added take readings, so most tests add theirs first.
            if (register && !_db.Devices.Any(d => d.Name == name))
                Existing(name, processor is SmokeProcessor ? "Smoke" : processor is WaterLeakProcessor ? "Leak" : null);
            var data = JsonDocument.Parse($"{{\"{processor.SensorDataKey}\": {value}}}").RootElement;
            processor.TryProcess(data, name, out var reading).Should().BeTrue();
            var readings = _readings.Object;
            var engine = new RuleEngineService(_db, readings, NullLogger<RuleEngineService>.Instance, _alerts.Object,
                _email.Object, Mock.Of<ISmsService>(), _mqtt.Object, _commands.Object);
            return new CreateReadingCommandHandler(_db, readings, engine, _alerts.Object, NullLogger<CreateReadingCommandHandler>.Instance)
                .Handle(reading!, default);
        }

        private void Alarms(string title, Times times) =>
            _alerts.Verify(a => a.SendSafetyAlarm(title, It.IsAny<string>(), It.IsAny<Device>(), It.IsAny<bool>()), times);

        [Fact]
        public async Task Smoke_with_no_rule_raises_one_alarm_and_the_buzzer_and_children_are_in_the_audience()
        {
            await Send(new SmokeProcessor(), "MQ2 unit 7", 1); // brand new, and the name says nothing about smoke
            await Send(new SmokeProcessor(), "MQ2 unit 7", 1);

            Alarms("Smoke alarm", Times.Once());
            _mqtt.Verify(m => m.PublishAlertAsync(true), Times.Once);
            _db.Devices.Single().SensorType.Should().Be("Smoke");
            IoTendra.Application.Common.AlarmAudience.IsSafety(_db.Devices.Single()).Should().BeTrue();
        }

        [Fact]
        public async Task A_reading_from_a_name_nobody_added_is_ignored_even_smoke()
        {
            var id = await Send(new SmokeProcessor(), "Stranger", 1, register: false);

            id.Should().Be(Guid.Empty);
            _db.Devices.Should().BeEmpty("nothing is made up from a message");
            Alarms("Smoke alarm", Times.Never());
            _mqtt.Verify(m => m.PublishAlertAsync(true), Times.Never);
        }

        [Fact]
        public async Task The_name_matches_whatever_the_capital_letters_and_spaces()
        {
            Existing("Kitchen Smoke", "Smoke");

            await Send(new SmokeProcessor(), " kitchen SMOKE ", 1, register: false);

            Alarms("Smoke alarm", Times.Once());
            _db.Devices.Count().Should().Be(1);
        }

        [Fact]
        public async Task A_message_cannot_use_the_name_of_an_actuator()
        {
            Existing("Front Door", "Door", DeviceType.Actuator);

            var id = await Send(new TemperatureProcessor(), "Front Door", 21, register: false);

            id.Should().Be(Guid.Empty);
            _db.Devices.Count().Should().Be(1);
        }

        [Fact]
        public async Task A_slow_mail_server_does_not_hold_up_the_next_message()
        {
            var role = new Role("Admin", RoleType.Admin, "admin");
            _db.Roles.Add(role);
            var parent = new User("parent", "parent@example.com", role.Id);
            parent.SetPassword("hash");
            _db.Users.Add(parent);
            _db.SaveChanges();
            var started = new TaskCompletionSource();
            var never = new TaskCompletionSource();
            _email.Setup(e => e.SendAlarmEmailAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<double>()))
                .Returns(() => { started.TrySetResult(); return never.Task; });

            // The MQTT listener handles one message at a time, and device replies come through it too.
            await Send(new SmokeProcessor(), "Slow mail detector", 1).WaitAsync(TimeSpan.FromSeconds(5));

            await started.Task.WaitAsync(TimeSpan.FromSeconds(5)); // the mail is still being sent
        }

        [Fact]
        public async Task The_alarm_is_raised_before_the_reading_is_saved_and_even_if_saving_fails()
        {
            var order = new List<string>();
            _mqtt.Setup(m => m.PublishAlertAsync(true)).Callback(() => order.Add("buzzer")).Returns(Task.CompletedTask);
            _alerts.Setup(a => a.SendSafetyAlarm(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Device>(), It.IsAny<bool>()))
                .Callback(() => order.Add("alarm")).Returns(Task.CompletedTask);
            _readings.Setup(r => r.InsertAsync(It.IsAny<SensorReading>(), It.IsAny<CancellationToken>()))
                .Callback(() => order.Add("save")).ThrowsAsync(new TimeoutException("database down"));
            _readings.Setup(r => r.GetLatestByDeviceAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
                .ThrowsAsync(new TimeoutException("database down"));

            await Send(new SmokeProcessor(), "Detector with database down", 1);

            order.Should().Equal("buzzer", "alarm", "save");
        }

        [Fact]
        public async Task Smoke_from_a_device_set_as_something_else_goes_to_its_own_smoke_device()
        {
            var room = new SubAccount { Name = "Hall" };
            var pir = new Device("Hall node", "s1", "home/Hall node", DeviceType.Sensor, sensorType: "Motion");
            pir.AssignToSubAccount(room.Id);
            _db.SubAccounts.Add(room);
            _db.Devices.Add(pir);
            _db.SaveChanges();

            await Send(new SmokeProcessor(), "Hall node", 1);

            Alarms("Smoke alarm", Times.Once());
            var smoke = _db.Devices.Single(d => d.Name == "Hall node Smoke");
            (smoke.SensorType, smoke.SubAccountId).Should().Be(("Smoke", room.Id));
            _db.Devices.Single(d => d.Name == "Hall node").SensorType.Should().Be("Motion");
        }

        [Fact]
        public async Task A_rule_with_a_reading_below_one_never_silences_the_buzzer()
        {
            _db.AutomationRules.Add(new AutomationRule("freezing", "Outside", "Value < 0", "System", "SystemAlert"));
            _db.SaveChanges();

            await Send(new TemperatureProcessor(), "Outside", -3);

            _alerts.Verify(a => a.SendAlarm("freezing", It.IsAny<string>(), It.IsAny<Device>()), Times.Once);
            _mqtt.Verify(m => m.PublishAlertAsync(false), Times.Never);
        }

        // Newest first, as the readings database gives them: [this reading, the one before].
        private void History(double current, double previous) =>
            _readings.Setup(r => r.GetByDeviceAsync(It.IsAny<Guid>(), 2, It.IsAny<CancellationToken>()))
                .ReturnsAsync(new[] { new SensorReading(Guid.NewGuid(), current, "x"), new SensorReading(Guid.NewGuid(), previous, "x") });

        [Fact]
        public async Task A_rule_that_stays_true_alerts_only_when_it_becomes_true()
        {
            var rule = new AutomationRule("hot", "Attic", "Value > 30", "System", "SystemAlert");
            _db.AutomationRules.Add(rule);
            _db.SaveChanges();
            void Alerted(int times) => _alerts.Verify(a => a.SendAlarm("hot", It.IsAny<string>(), It.IsAny<Device>()), Times.Exactly(times));
            void LastAlertWasLongAgo() => _db.Entry(rule).Property(r => r.LastTriggeredAt).CurrentValue = DateTime.UtcNow.AddHours(-1);

            History(32, 31); // already hot when the rule was made
            await Send(new TemperatureProcessor(), "Attic", 32);
            Alerted(1);

            LastAlertWasLongAgo();
            await Send(new TemperatureProcessor(), "Attic", 32); // still hot
            Alerted(1);

            History(32, 29);
            await Send(new TemperatureProcessor(), "Attic", 32); // hot again
            await Send(new TemperatureProcessor(), "Attic", 32); // flicker: too soon for a second message
            Alerted(2);
        }

        [Fact]
        public async Task A_rule_that_switches_a_device_neither_alerts_nor_sounds_the_buzzer()
        {
            Existing("Lamp", "Light", DeviceType.Actuator);
            _db.AutomationRules.Add(new AutomationRule("lamp on", "Hall PIR", "Value >= 1", "Lamp", "TurnOn"));
            _db.SaveChanges();

            await Send(new MotionProcessor(), "Hall PIR", 1);

            _commands.Verify(c => c.RunAutomationAsync(It.IsAny<Guid>(), true, "lamp on"), Times.Once);
            _alerts.Verify(a => a.SendAlarm(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Device>()), Times.Never);
            _mqtt.Verify(m => m.PublishAlertAsync(true), Times.Never);
        }

        [Fact]
        public async Task A_sudden_jump_is_shown_in_the_app_once()
        {
            History(40, 20);
            await Send(new TemperatureProcessor(), "Jumpy", 40);
            await Send(new TemperatureProcessor(), "Jumpy", 40);

            _alerts.Verify(a => a.SendAlarm("Unusual Activity", It.IsAny<string>(), It.IsAny<Device>()), Times.Once);
        }

        private Device Existing(string name, string? kind, DeviceType type = DeviceType.Sensor, Guid? room = null)
        {
            var device = new Device(name, Guid.NewGuid().ToString(), "home/" + name, type, sensorType: kind);
            if (room != null) device.AssignToSubAccount(room.Value);
            _db.Devices.Add(device);
            _db.SaveChanges();
            return device;
        }

        [Fact]
        public async Task An_existing_unset_sensor_that_sends_other_readings_is_not_turned_into_a_smoke_sensor()
        {
            Existing("Kitchen Node", null);

            await Send(new SmokeProcessor(), "Kitchen Node", 0);

            _db.Devices.Single(d => d.Name == "Kitchen Node").SensorType.Should().BeNull();
            _db.Devices.Single(d => d.Name == "Kitchen Node Smoke").SensorType.Should().Be("Smoke");
        }

        [Fact]
        public async Task An_existing_unset_sensor_named_for_smoke_learns_its_kind()
        {
            Existing("Kitchen Smoke", null);

            await Send(new SmokeProcessor(), "Kitchen Smoke", 0);

            _db.Devices.Single().SensorType.Should().Be("Smoke");
        }

        [Fact]
        public async Task A_smoke_device_that_also_sends_other_readings_keeps_smoke_and_moves_the_rest()
        {
            var room = new SubAccount { Name = "Garage" };
            _db.SubAccounts.Add(room);
            _db.SaveChanges();
            Existing("Garage Node", "Smoke", room: room.Id);

            await Send(new TemperatureProcessor(), "Garage Node", 21);
            await Send(new SmokeProcessor(), "Garage Node", 0);

            _db.Devices.Select(d => d.Name).Should().BeEquivalentTo("Garage Node", "Garage Node Readings");
            var readings = _db.Devices.Single(d => d.Name == "Garage Node Readings");
            (readings.SensorType, readings.SubAccountId).Should().Be(("Readings", room.Id));
            _db.Devices.Single(d => d.Name == "Garage Node").SensorType.Should().Be("Smoke");
        }

        [Fact]
        public async Task A_readings_device_is_never_taken_for_smoke_even_when_its_name_says_smoke()
        {
            Existing("Kitchen Smoke", "Smoke");

            await Send(new TemperatureProcessor(), "Kitchen Smoke", 21);

            var readings = _db.Devices.Single(d => d.Name == "Kitchen Smoke Readings");
            AlarmAudience.IsSafety(readings).Should().BeFalse();
            AlarmAudience.IsSafety(_db.Devices.Single(d => d.Name == "Kitchen Smoke")).Should().BeTrue();
        }

        [Fact]
        public async Task A_new_node_gets_the_same_names_whichever_reading_comes_first_in_the_message()
        {
            var inMessage = new List<CreateReadingCommand>
            {
                new() { DeviceName = "Node", Value = 0, SafetyKind = "Smoke" },
                new() { DeviceName = "Node", Value = 500 },
            };
            Existing("Node", "Light");
            foreach (var reading in SafetyReadings.NonSafetyFirst(inMessage))
                await new CreateReadingCommandHandler(_db, _readings.Object, NewEngine(), _alerts.Object,
                    NullLogger<CreateReadingCommandHandler>.Instance).Handle(reading, default);

            _db.Devices.Select(d => d.Name + ":" + d.SensorType).Should().BeEquivalentTo("Node:Light", "Node Smoke:Smoke");
        }

        private RuleEngineService NewEngine() => new(_db, _readings.Object, NullLogger<RuleEngineService>.Instance, _alerts.Object,
            _email.Object, Mock.Of<ISmsService>(), _mqtt.Object, _commands.Object);

        [Fact]
        public async Task A_disabled_or_waiting_user_gets_no_alarm_email()
        {
            var role = new Role("Admin", RoleType.Admin, "admin");
            _db.Roles.Add(role);
            User Person(string name, Action<User> state) { var u = new User(name, name + "@example.com", role.Id); state(u); _db.Users.Add(u); return u; }
            Person("active", u => u.SetPassword("hash"));
            Person("disabled", u => { u.SetPassword("hash"); u.ToggleStatus(false); });
            Person("waiting", _ => { });
            _db.SaveChanges();
            var sentTo = new List<string>();
            var active = new TaskCompletionSource();
            _email.Setup(e => e.SendAlarmEmailAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<double>()))
                .Callback<string, string, string, double>((to, _, _, _) => { lock (sentTo) sentTo.Add(to); if (to.StartsWith("active")) active.TrySetResult(); })
                .Returns(Task.CompletedTask);

            await Send(new SmokeProcessor(), "Detector", 1);
            await active.Task.WaitAsync(TimeSpan.FromSeconds(5));
            await Task.Delay(300);

            lock (sentTo) sentTo.Should().Equal("active@example.com");
        }

        [Fact]
        public async Task A_turn_on_rule_still_works_when_earlier_readings_cannot_be_read_but_only_every_30_seconds()
        {
            Existing("Fan", "Light", DeviceType.Actuator);
            _db.AutomationRules.Add(new AutomationRule("fan", "Hot", "Value > 30", "Fan", "TurnOn"));
            _db.SaveChanges();
            _readings.Setup(r => r.GetByDeviceAsync(It.IsAny<Guid>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
                .ThrowsAsync(new TimeoutException("database down"));

            await Send(new TemperatureProcessor(), "Hot", 40);
            await Send(new TemperatureProcessor(), "Hot", 41);

            _commands.Verify(c => c.RunAutomationAsync(It.IsAny<Guid>(), true, "fan"), Times.Once);
        }

        [Fact]
        public async Task A_reading_that_could_not_be_stored_has_no_id()
        {
            _readings.Setup(r => r.InsertAsync(It.IsAny<SensorReading>(), It.IsAny<CancellationToken>())).ThrowsAsync(new TimeoutException());

            (await Send(new TemperatureProcessor(), "Outside", 5)).Should().Be(Guid.Empty);
        }

        [Fact]
        public async Task A_failed_live_alarm_is_scheduled_for_a_quick_retry_and_a_sent_one_for_the_next_repeat()
        {
            _alerts.SetupSequence(a => a.SendSafetyAlarm(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Device>(), It.IsAny<bool>()))
                .ThrowsAsync(new InvalidOperationException("database is locked"))
                .Returns(Task.CompletedTask);

            await Send(new SmokeProcessor(), "Retry detector", 1);
            await Send(new SmokeProcessor(), "Fine detector", 1);

            var next = (string name) => RuleEngineService.SafetyThrottle.NextAllowed(_db.Devices.Single(d => d.Name == name).Id)!.Value - DateTime.UtcNow;
            next("Retry detector").Should().BeLessThan(TimeSpan.FromMinutes(1));
            next("Fine detector").Should().BeGreaterThan(TimeSpan.FromMinutes(4));
        }

        [Fact]
        public async Task A_water_leak_raises_its_own_alarm()
        {
            await Send(new WaterLeakProcessor(), "Under sink", 1);
            Alarms("Water leak alarm", Times.Once());
            _db.Devices.Single().SensorType.Should().Be("Leak");
        }

        [Fact]
        public async Task Clear_smoke_and_motion_raise_nothing()
        {
            await Send(new SmokeProcessor(), "Detector", 0);
            await Send(new MotionProcessor(), "Hall PIR", 1);
            _alerts.Verify(a => a.SendAlarm(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Device>()), Times.Never);
            _alerts.Verify(a => a.SendSafetyAlarm(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Device>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task A_rule_on_a_smoke_sensor_does_not_alarm_a_second_time()
        {
            _db.AutomationRules.Add(new AutomationRule("my smoke rule", "Kitchen detector", "Value > 0", "System", "SystemAlert"));
            _db.SaveChanges();

            await Send(new SmokeProcessor(), "Kitchen detector", 1);

            Alarms("Smoke alarm", Times.Once());
            _alerts.Verify(a => a.SendAlarm("my smoke rule", It.IsAny<string>(), It.IsAny<Device>()), Times.Never);
        }

        [Fact]
        public void It_repeats_while_active_and_starts_again_after_clearing_but_not_on_flicker()
        {
            var throttle = new SafetyAlarmThrottle();
            var id = Guid.NewGuid();
            var t = new DateTime(2026, 12, 1, 12, 0, 0, DateTimeKind.Utc);

            throttle.ShouldRaise(id, true, t).Should().BeTrue();
            throttle.ShouldRaise(id, true, t.AddMinutes(4)).Should().BeFalse();
            throttle.ShouldRaise(id, true, t.AddMinutes(5)).Should().BeTrue("it is still going");

            throttle.ShouldRaise(id, false, t.AddMinutes(5).AddSeconds(2)).Should().BeFalse();
            throttle.ShouldRaise(id, true, t.AddMinutes(5).AddSeconds(4)).Should().BeFalse("a flickering sensor must not flood");

            throttle.ShouldRaise(id, false, t.AddMinutes(7));
            throttle.ShouldRaise(id, true, t.AddMinutes(7).AddSeconds(2)).Should().BeTrue("a new event");
        }
    }
}
