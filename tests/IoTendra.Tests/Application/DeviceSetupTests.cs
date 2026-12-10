using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Services;
using IoTendra.Application.DTOs;
using IoTendra.Application.Features.Devices.Commands.RegisterDevice;
using IoTendra.Application.Features.Devices.Commands.RemoveDevice;
using IoTendra.Application.Features.Devices.Commands.RenameDevice;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace IoTendra.Tests.Application
{
    public class DeviceSetupTests : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ApplicationDbContext _db;
        private readonly SubAccount _room = new() { Name = "Kids Room" };
        private readonly Mock<INotificationService> _alerts = new();

        public DeviceSetupTests()
        {
            _connection.Open();
            _db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(_connection).Options);
            _db.Database.EnsureCreated();
            _db.SubAccounts.Add(_room);
            _db.SaveChanges();
        }

        public void Dispose()
        {
            _db.Dispose();
            _connection.Dispose();
        }

        private Task<DeviceDto> Add(string name, DeviceType type, string kind, Guid? room = null) =>
            new RegisterDeviceCommandHandler(_db).Handle(new RegisterDeviceCommand(name, type, kind, room ?? _room.Id), default);

        private Task<bool> Rename(Guid id, string to) =>
            new RenameDeviceCommandHandler(_db).Handle(new RenameDeviceCommand(id, to), default);

        private Task Reading(string sentName, double value)
        {
            var readings = new Mock<ISensorReadingRepository>();
            var engine = new RuleEngineService(_db, readings.Object, NullLogger<RuleEngineService>.Instance, _alerts.Object,
                Mock.Of<IEmailService>(), Mock.Of<ISmsService>(), Mock.Of<IServiceScopeFactory>(), Mock.Of<IMqttPublisher>(),
                new ConfigurationBuilder().Build(), Mock.Of<IDeviceCommands>());
            return new CreateReadingCommandHandler(_db, readings.Object, engine, _alerts.Object, Mock.Of<IDeviceHealthRuleService>(), NullLogger<CreateReadingCommandHandler>.Instance)
                .Handle(new CreateReadingCommand { DeviceName = sentName, Value = value, Unit = "bool" }, default);
        }

        [Fact]
        public async Task A_new_sensor_gets_an_offline_rule_and_the_name_has_a_limit()
        {
            await Add("Hall PIR", DeviceType.Sensor, "Motion");

            _db.AutomationRules.Should().ContainSingle(r => r.TriggerDevice == "Hall PIR" && r.Condition == "NoData > 5");
            await FluentActions.Awaiting(() => Add(new string('x', 61), DeviceType.Sensor, "Motion")).Should().ThrowAsync<InvalidOperationException>();
        }

        [Fact]
        public async Task A_new_actuator_is_off_in_its_room_with_an_address()
        {
            var added = await Add(" Lamp ", DeviceType.Actuator, "Light");

            var device = _db.Devices.Single(d => d.Id == added.Id);
            device.Name.Should().Be("Lamp");
            device.IsActive.Should().BeFalse();
            device.SubAccountId.Should().Be(_room.Id);
            device.SensorType.Should().Be("Light");
            added.MqttTopic.Should().Be("kids-room/light/1");
            (await Add("Lamp two", DeviceType.Actuator, "Light")).MqttTopic.Should().Be("kids-room/light/2");
        }

        [Fact]
        public async Task A_new_sensor_listens_for_its_name()
        {
            (await Add("Hall PIR", DeviceType.Sensor, "Motion")).MqttTopic.Should().Be("home/Hall PIR");
        }

        [Theory]
        [InlineData("", "Light")]
        [InlineData("   ", "Light")]
        [InlineData("Lamp", "Toaster")]
        public async Task Bad_input_is_refused(string name, string kind) =>
            await FluentActions.Awaiting(() => Add(name, DeviceType.Actuator, kind)).Should().ThrowAsync<InvalidOperationException>();

        [Fact]
        public async Task A_missing_room_or_taken_name_is_refused()
        {
            await FluentActions.Awaiting(() => Add("Lamp", DeviceType.Actuator, "Light", Guid.NewGuid())).Should().ThrowAsync<InvalidOperationException>();
            await Add("Lamp", DeviceType.Actuator, "Light");
            await FluentActions.Awaiting(() => Add("LAMP", DeviceType.Actuator, "Light")).Should().ThrowAsync<InvalidOperationException>();
        }

        [Fact]
        public async Task A_name_an_older_renamed_sensor_still_sends_is_refused()
        {
            var first = await Add("PIR", DeviceType.Sensor, "Motion");
            await Rename(first.Id, "Door watcher");
            await FluentActions.Awaiting(() => Add("PIR", DeviceType.Sensor, "Motion")).Should().ThrowAsync<InvalidOperationException>();
        }

        [Fact]
        public async Task A_renamed_sensor_keeps_its_readings_and_rules()
        {
            var sensor = await Add("PIR", DeviceType.Sensor, "Motion");
            await Rename(sensor.Id, "Door watcher");
            _db.AutomationRules.Add(new AutomationRule("seen", "Door watcher", "Value > 0", "System", "SystemAlert"));
            _db.SaveChanges();

            await Reading("PIR", 1);

            _db.Devices.Should().ContainSingle();
            _db.Devices.Single().LastSeen.Should().NotBeNull();
            _alerts.Verify(a => a.SendAlarm("seen", It.IsAny<string>(), It.Is<Device>(d => d.Name == "Door watcher")), Times.Once);
        }

        [Fact]
        public async Task Names_that_differ_only_in_capital_letters_are_the_same_name_on_any_computer()
        {
            // On a Turkish computer "PIR".ToLower() is "pır", which SQLite's lower() never gives.
            await Add("PIR", DeviceType.Sensor, "Motion");

            await FluentActions.Awaiting(() => Add("pir", DeviceType.Sensor, "Motion")).Should().ThrowAsync<InvalidOperationException>();
            var other = await Add("Other", DeviceType.Sensor, "Motion");
            (await Rename(other.Id, "PIR")).Should().BeFalse();
            await Reading("pir", 1);
            _db.Devices.Single(d => d.Name == "PIR").LastSeen.Should().NotBeNull();
        }

        [Fact]
        public async Task A_sensor_nobody_added_is_not_created_by_its_readings()
        {
            await Reading("Mystery", 1);
            _db.Devices.Should().BeEmpty();
        }

        [Fact]
        public async Task Removing_a_device_deletes_its_rules_and_takes_it_out_of_scenes()
        {
            var lamp = await Add("Lamp", DeviceType.Actuator, "Light");
            var other = await Add("Other", DeviceType.Actuator, "Light");
            _db.AutomationRules.Add(new AutomationRule("uses lamp", "x", "Value > 0", "Lamp", "TurnOn"));
            _db.AutomationRules.Add(new AutomationRule("unrelated", "x", "Value > 0", "Other", "TurnOn"));
            var byId = Scene("by id", new SceneAction { DeviceId = lamp.Id.ToString(), DeviceName = "old" },
                new SceneAction { DeviceId = other.Id.ToString(), DeviceName = "Other" });
            var byName = Scene("by name only", new SceneAction { DeviceName = "Lamp" });
            Scene("not using it", new SceneAction { DeviceId = other.Id.ToString(), DeviceName = "Lamp" });
            _db.SaveChanges();
            var handler = new RemoveDeviceHandler(_db);

            var usage = await handler.Handle(new GetDeviceUsageQuery(lamp.Id), default);
            usage!.Rules.Should().Equal("uses lamp");
            usage.Scenes.Should().BeEquivalentTo("by id", "by name only");

            (await handler.Handle(new RemoveDeviceCommand(lamp.Id), default)).Should().BeTrue();

            _db.Devices.Select(d => d.Name).Should().Equal("Other");
            _db.AutomationRules.Select(r => r.Name).Should().Equal("unrelated");
            _db.SmartScenes.Should().HaveCount(3);
            ActionsOf(byId).Select(a => a.DeviceName).Should().Equal("Other");
            ActionsOf(byName).Should().BeEmpty();
            (await handler.Handle(new GetDeviceUsageQuery(lamp.Id), default)).Should().BeNull();
        }

        private SmartScene Scene(string name, params SceneAction[] actions)
        {
            var scene = new SmartScene(name, "x", SceneTemplateType.Custom, Guid.Empty, "ACTIVATE", "");
            scene.UpdateConfig(JsonSerializer.Serialize(new SmartSceneConfig { Triggers = { new SceneTrigger { Actions = actions.ToList() } } }));
            _db.SmartScenes.Add(scene);
            return scene;
        }

        private static List<SceneAction> ActionsOf(SmartScene scene) =>
            JsonSerializer.Deserialize<SmartSceneConfig>(scene.ConfigJson!)!.Triggers.Single().Actions;
    }
}
