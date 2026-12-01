using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using IoTendra.Infrastructure.Services;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace IoTendra.Tests.Application
{
    public class DeviceCommandTests : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ServiceProvider _services;
        private readonly Mock<INotificationService> _alerts = new();
        private readonly Board _board = new();
        private readonly DeviceCommandService _commands;

        /// <summary>Stands in for the broker and every board.</summary>
        private class Board : IMqttPublisher
        {
            public List<(string Topic, string Command)> Sent { get; } = new();
            public DeviceCommandService Server = null!;
            public Func<string, bool, bool?> Answer = (_, wanted) => wanted; // null = silent
            public bool BrokerDown;

            public Task PublishCommandAsync(string topic, string command, string commandId)
            {
                if (BrokerDown) throw new InvalidOperationException("broker down");
                Sent.Add((topic, command));
                var state = Answer(topic, command == "ON");
                if (state != null) _ = Task.Run(() => Server.ReportAsync(topic, state.Value, commandId));
                return Task.CompletedTask;
            }

            public Task PublishAlertAsync(bool alertActive) => Task.CompletedTask;
        }

        public DeviceCommandTests()
        {
            _connection.Open();
            var services = new ServiceCollection();
            services.AddDbContext<ApplicationDbContext>(o => o.UseSqlite(_connection));
            services.AddScoped<IApplicationDbContext>(p => p.GetRequiredService<ApplicationDbContext>());
            services.AddScoped(_ => _alerts.Object);
            _services = services.BuildServiceProvider();
            using (var scope = _services.CreateScope())
                scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.EnsureCreated();

            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { ["Mqtt:ReplyTimeoutSeconds"] = "1" }).Build();
            _commands = new DeviceCommandService(_board, _services.GetRequiredService<IServiceScopeFactory>(), config,
                NullLogger<DeviceCommandService>.Instance);
            _board.Server = _commands;
        }

        public void Dispose()
        {
            _services.Dispose();
            _connection.Dispose();
        }

        private Guid Add(string name, string topic, bool on = false, Guid? room = null, string? kind = null)
        {
            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var device = new Device(name, Guid.NewGuid().ToString(), topic, DeviceType.Actuator, sensorType: kind);
            device.SetState(on);
            if (room != null)
            {
                if (!db.SubAccounts.Any(s => s.Id == room)) db.SubAccounts.Add(new SubAccount { Id = room.Value, Name = room.ToString()! });
                device.AssignToSubAccount(room.Value);
            }
            db.Devices.Add(device);
            db.SaveChanges();
            return device.Id;
        }

        private bool IsOn(Guid id)
        {
            using var scope = _services.CreateScope();
            return scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Devices.Single(d => d.Id == id).IsActive;
        }

        [Fact]
        public async Task State_changes_when_the_board_confirms()
        {
            var id = Add("Hall Chandelier", "hall/light/1");
            (await _commands.SetAsync(id, true)).Should().Be(CommandResult.Done);
            IsOn(id).Should().BeTrue();
            _board.Sent.Should().Equal(("hall/light/1", "ON"));
        }

        [Fact]
        public async Task Silent_board_leaves_state_alone()
        {
            var id = Add("Hall Chandelier", "hall/light/1");
            _board.Answer = (_, _) => null;
            (await _commands.SetAsync(id, true)).Should().Be(CommandResult.NoReply);
            IsOn(id).Should().BeFalse();
        }

        [Fact]
        public async Task Broker_down_leaves_state_alone()
        {
            var id = Add("Hall Chandelier", "hall/light/1");
            _board.BrokerDown = true;
            (await _commands.SetAsync(id, true)).Should().Be(CommandResult.NotSent);
            IsOn(id).Should().BeFalse();
        }

        [Fact]
        public async Task Board_reporting_the_other_state_is_not_success()
        {
            var id = Add("Hall Chandelier", "hall/light/1");
            _board.Answer = (_, _) => false;
            (await _commands.SetAsync(id, true)).Should().Be(CommandResult.Refused);
        }

        [Fact]
        public async Task A_late_or_unasked_report_still_updates_state()
        {
            var id = Add("Parent Bedroom Night Light", "home/commands/parent_bedroom/light/3");
            await _commands.ReportAsync("parent_bedroom/light/3", true, "old-command");
            IsOn(id).Should().BeTrue();
        }

        [Fact]
        public async Task Opening_a_window_closes_the_other_side_in_the_same_room_only()
        {
            var down = Guid.NewGuid();
            var up = Guid.NewGuid();
            var left = Add("Window - Left", "down/window/L", room: down);
            var right = Add("Window - Right", "down/window/R", on: true, room: down);
            var upstairs = Add("Window - Right", "up/window/R", on: true, room: up);

            (await _commands.SetAsync(left, true)).Should().Be(CommandResult.Done);

            _board.Sent.Should().Equal(("down/window/R", "OFF"), ("down/window/L", "ON"));
            IsOn(right).Should().BeFalse();
            IsOn(upstairs).Should().BeTrue();
        }

        [Fact]
        public async Task Window_stays_shut_when_the_other_side_does_not_close()
        {
            var room = Guid.NewGuid();
            var left = Add("Window - Left", "a/window/L", room: room);
            Add("Window - Right", "a/window/R", on: true, room: room);
            _board.Answer = (_, _) => null;

            (await _commands.SetAsync(left, true)).Should().Be(CommandResult.NoReply);
            _board.Sent.Should().Equal(("a/window/R", "OFF"));
        }

        [Fact]
        public async Task Automation_never_unlocks_a_door_but_may_lock_it()
        {
            var id = Add("Garage Main Entry", "garage/door/1");
            (await _commands.RunAutomationAsync(id, true, "Morning")).Should().Be(CommandResult.Blocked);
            _board.Sent.Should().BeEmpty();
            _alerts.Verify(a => a.SendAlarm("Morning", It.Is<string>(m => m.Contains("stays locked")), It.IsAny<Device>()), Times.Once);

            (await _commands.RunAutomationAsync(id, false, "Night")).Should().Be(CommandResult.Done);
        }

        [Theory]
        [InlineData("Gate", "x/y/1", "Door", CommandResult.Blocked)]
        [InlineData("Door lamp", "hall/light/9", "Light", CommandResult.Done)]
        public async Task The_chosen_kind_decides_what_counts_as_a_door(string name, string topic, string kind, CommandResult expected) =>
            (await _commands.RunAutomationAsync(Add(name, topic, kind: kind), true, "Rule")).Should().Be(expected);

        [Fact]
        public async Task A_person_can_unlock_a_door()
        {
            var id = Add("Hall Front Door", "hall/door/1");
            (await _commands.SetAsync(id, true)).Should().Be(CommandResult.Done);
        }

        [Fact]
        public async Task Automation_alerts_when_the_device_does_not_answer()
        {
            var id = Add("Kitchen Curtain 1", "kitchen/curtain/1");
            _board.Answer = (_, _) => null;
            await _commands.RunAutomationAsync(id, true, "Good morning");
            _alerts.Verify(a => a.SendAlarm("Good morning", "Kitchen Curtain 1 did not answer.", It.Is<Device>(d => d.Name == "Kitchen Curtain 1")), Times.Once);
        }
    }
}
