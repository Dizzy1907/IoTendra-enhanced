using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Features.Devices.Commands.RenameDevice;
using IoTendra.Application.Features.Users.Commands.CreateUser;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace IoTendra.Tests.Application
{
    public class AuditFixTests : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ApplicationDbContext _db;

        public AuditFixTests()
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

        private Role AddRole()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            _db.Roles.Add(role);
            return role;
        }

        [Theory] // the exact names the profile page saves
        [InlineData(null, 1, 0)]
        [InlineData("""{"notifications":true,"notifyByEmail":false,"notifyBySms":true}""", 0, 1)]
        [InlineData("""{"notifications":false,"notifyByEmail":true,"notifyBySms":true}""", 0, 0)]
        public async Task Alerts_go_out_the_way_the_profile_page_says(string? saved, int emails, int texts)
        {
            var user = new User("ann", "ann@x.com", AddRole().Id);
            user.SetPassword("hash");
            user.UpdateProfile("ann", null, "+900000000000");
            if (saved != null) user.UpdateOwnPreferences(saved);
            _db.Users.Add(user);
            var rule = new AutomationRule("hot", "Hall", "Value > 30", "System", "SystemAlert");
            rule.Update("hot", "Hall", "Value > 30", "System", "SystemAlert", """{"notificationMethods":["email","sms"]}""");
            _db.AutomationRules.Add(rule);
            await _db.SaveChangesAsync();
            var email = new Mock<IEmailService>();
            var sms = new Mock<ISmsService>();
            var engine = new RuleEngineService(_db, Mock.Of<ISensorReadingRepository>(), NullLogger<RuleEngineService>.Instance,
                Mock.Of<INotificationService>(), email.Object, sms.Object, Mock.Of<IMqttPublisher>(), Mock.Of<IDeviceCommands>());

            await engine.EvaluateRulesAsync("Hall", 35, default);

            // They are sent in the background: wait for the wanted ones, then a moment for any unwanted one.
            SpinWait.SpinUntil(() => email.Invocations.Count >= emails && sms.Invocations.Count >= texts, 5000);
            await Task.Delay(200);
            email.Invocations.Count.Should().Be(emails);
            sms.Invocations.Count.Should().Be(texts);
        }

        [Fact]
        public async Task A_renamed_device_cannot_take_another_sensors_address_or_an_overlong_name()
        {
            var smoke = new Device("Smoke", "s1", "home/Smoke", DeviceType.Sensor);
            var lamp = new Device("Lamp", "s2", "hall/light/1", DeviceType.Actuator);
            smoke.Rename("Kitchen"); // its board still sends "Smoke"
            _db.Devices.AddRange(smoke, lamp);
            await _db.SaveChangesAsync();
            var handler = new RenameDeviceCommandHandler(_db);

            (await handler.Handle(new RenameDeviceCommand(lamp.Id, "Smoke"), default)).Should().BeFalse();
            (await handler.Handle(new RenameDeviceCommand(lamp.Id, new string('x', 61)), default)).Should().BeFalse();
            (await handler.Handle(new RenameDeviceCommand(lamp.Id, "  Hall lamp "), default)).Should().BeTrue();
            lamp.Name.Should().Be("Hall lamp");
        }

        [Fact]
        public async Task One_email_makes_one_account_whatever_the_capital_letters()
        {
            var role = AddRole();
            await _db.SaveChangesAsync();
            var handler = new CreateUserCommandHandler(_db, Mock.Of<IAuditLogRepository>());

            (await handler.Handle(new CreateUserCommand("a", "A@x.com", role.Id, null), default)).Success.Should().BeTrue();
            (await handler.Handle(new CreateUserCommand("b", "a@X.com", role.Id, null), default)).Success.Should().BeFalse();
        }

        [Fact]
        public void A_scene_does_not_run_for_a_time_that_passed_before_it_was_saved()
        {
            var scene = new SmartScene("s", "x", SceneTemplateType.Custom, Guid.Empty, "ACTIVATE", "0 8 * * *");
            scene.LastRunAt.Should().NotBeNull();
        }
    }
}
