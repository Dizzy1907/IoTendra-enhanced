using System.Security.Claims;
using System.Text.Json;
using IoTendra.Api.Controllers;
using IoTendra.Api.Hubs;
using IoTendra.Api.Services;
using IoTendra.Application.Common;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Application.Features.Users.Commands.DeleteUser;
using IoTendra.Application.Features.Users.Commands.UpdateUser;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using IoTendra.Infrastructure.Services;
using FluentAssertions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace IoTendra.Tests.Application
{
    public class FamilySafetyTests : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ApplicationDbContext _db;
        private readonly Role _adminRole = new("Admin", RoleType.Admin, "admin");
        private readonly Role _adultRole = new("Adult", RoleType.Adult, "adult");
        private readonly Role _childRole = new("Child", RoleType.Child, "child");
        private readonly SubAccount _roomOne = new() { Name = "One" };
        private readonly SubAccount _roomTwo = new() { Name = "Two" };

        public FamilySafetyTests()
        {
            _connection.Open();
            _db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(_connection).Options);
            _db.Database.EnsureCreated();
            _db.Roles.AddRange(_adminRole, _adultRole, _childRole);
            _db.SubAccounts.AddRange(_roomOne, _roomTwo);
            _db.SaveChanges();
        }

        public void Dispose()
        {
            _db.Dispose();
            _connection.Dispose();
        }

        private User Person(string name, Role role, SubAccount? room = null, bool active = true)
        {
            var user = new User(name, name + "@example.com", role.Id);
            if (active) user.SetPassword("hash");
            if (active) user.ToggleStatus(true);
            if (room != null) user.SetAllowedRoomIds(new[] { room.Id.ToString() });
            _db.Users.Add(user);
            _db.SaveChanges();
            _db.Entry(user).Reference(u => u.UserRole).Load();
            return user;
        }

        private Device Thing(string name, SubAccount? room, string? kind = null, DeviceType type = DeviceType.Sensor)
        {
            var device = new Device(name, Guid.NewGuid().ToString(), "t/" + name, type, sensorType: kind);
            if (room != null) device.AssignToSubAccount(room.Id);
            _db.Devices.Add(device);
            _db.SaveChanges();
            return device;
        }

        // ---- alarms

        [Fact]
        public void Alarm_audience_follows_the_table()
        {
            var parent = Person("parent", _adultRole);
            var kid = Person("kid", _childRole, _roomOne);
            var ownMotion = Thing("PIR one", _roomOne, "Motion");
            var otherMotion = Thing("PIR two", _roomTwo, "Motion");
            var otherSmoke = Thing("Detector", _roomTwo, "Smoke");
            var oldLeak = Thing("Garage Water Leak Sensor", null);
            var waterTemp = Thing("Water Temperature", _roomTwo);

            foreach (var d in new Device?[] { ownMotion, otherMotion, otherSmoke, oldLeak, waterTemp, null })
                AlarmAudience.CanReceive(parent, d).Should().BeTrue();

            AlarmAudience.CanReceive(kid, ownMotion).Should().BeTrue();
            AlarmAudience.CanReceive(kid, otherMotion).Should().BeFalse();
            AlarmAudience.CanReceive(kid, otherSmoke).Should().BeTrue();
            AlarmAudience.CanReceive(kid, oldLeak).Should().BeTrue();
            AlarmAudience.CanReceive(kid, waterTemp).Should().BeFalse();
            AlarmAudience.CanReceive(kid, null).Should().BeFalse();
        }

        [Fact]
        public async Task An_alarm_is_sent_and_stored_only_for_its_audience()
        {
            var parent = Person("parent", _adminRole);
            var one = Person("one", _childRole, _roomOne);
            var two = Person("two", _childRole, _roomTwo);
            var sentTo = new List<string>();
            var clients = new Mock<IHubClients>();
            clients.Setup(c => c.Users(It.IsAny<IReadOnlyList<string>>()))
                .Callback<IReadOnlyList<string>>(ids => sentTo.AddRange(ids)).Returns(Mock.Of<IClientProxy>());
            var hub = new Mock<IHubContext<IotHub>>();
            hub.SetupGet(h => h.Clients).Returns(clients.Object);

            await new SignalRNotificationService(hub.Object, Mock.Of<IAuditLogRepository>(), _db)
                .SendAlarm("motion", "in one", Thing("PIR one", _roomOne, "Motion"));

            var expected = new[] { parent.Id.ToString(), one.Id.ToString() };
            sentTo.Should().BeEquivalentTo(expected);
            _db.Notifications.Select(n => n.UserId).ToList().Should().BeEquivalentTo(expected);
            sentTo.Should().NotContain(two.Id.ToString());
        }

        private NotificationController Inbox(User user) => new(_db)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()) }, "test"))
                }
            }
        };

        [Fact]
        public async Task Each_user_reads_and_clears_only_their_own_notifications()
        {
            var parent = Person("parent", _adminRole);
            var kid = Person("kid", _childRole, _roomOne);
            var forParent = new Notification { UserId = parent.Id.ToString(), Title = "p" };
            _db.Notifications.AddRange(forParent, new Notification { UserId = kid.Id.ToString(), Title = "k" });
            _db.SaveChanges();

            (await Inbox(kid).MarkAsRead(forParent.Id)).Should().BeOfType<NotFoundResult>();
            await Inbox(kid).ClearAll();

            _db.Notifications.Single(n => n.Title == "p").IsRead.Should().BeFalse();
            _db.Notifications.Single(n => n.Title == "k").IsRead.Should().BeTrue();
            var list = (OkObjectResult)await Inbox(parent).GetNotifications();
            JsonSerializer.Serialize(list.Value).Should().Contain("\"p\"").And.NotContain("\"k\"");
        }

        [Fact]
        public void Live_channel_needs_sign_in() =>
            typeof(IotHub).GetCustomAttributes(typeof(AuthorizeAttribute), false).Should().NotBeEmpty();

        // ---- scenes

        private static SmartScene Scene(params SceneAction[] actions)
        {
            var scene = new SmartScene("s", "x", SceneTemplateType.Custom, Guid.Empty, "ACTIVATE", "");
            scene.UpdateConfig(JsonSerializer.Serialize(new SmartSceneConfig { Triggers = { new SceneTrigger { Actions = actions.ToList() } } }));
            return scene;
        }

        [Fact]
        public void A_child_needs_every_device_of_a_scene()
        {
            var mine = Thing("Mine", _roomOne, "Light", DeviceType.Actuator);
            var theirs = Thing("Theirs", _roomTwo, "Light", DeviceType.Actuator);
            var all = new[] { mine, theirs };
            var accessible = new[] { mine.Id };
            SceneAction ById(Device d) => new() { DeviceId = d.Id.ToString() };
            bool Kid(SmartScene s) => SceneAccess.CanUse(s, _childRole, all, accessible);

            Kid(Scene(ById(mine))).Should().BeTrue();
            Kid(Scene()).Should().BeTrue();
            Kid(Scene(ById(mine), ById(theirs))).Should().BeFalse();
            Kid(Scene(new SceneAction { DeviceName = "Theirs" })).Should().BeFalse();
            SceneAccess.CanUse(Scene(ById(theirs)), _adultRole, all, Array.Empty<Guid>()).Should().BeTrue();

            var hidden = Scene(ById(mine));
            hidden.UpdateAllowedRoles(new[] { _adultRole.Id });
            Kid(hidden).Should().BeFalse();
        }

        // ---- readings

        [Fact]
        public async Task A_child_reads_only_their_own_sensors()
        {
            var kid = Person("kid", _childRole, _roomOne);
            var mine = Thing("Mine", _roomOne, "Temperature");
            Thing("Theirs", _roomTwo, "Temperature");
            var sensors = new Mock<ISensorReadingRepository>();
            sensors.Setup(s => s.GetLatestByDeviceAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Guid id, CancellationToken _) => new SensorReading(id, 1, "C"));
            var current = Mock.Of<IoTendra.Application.Interfaces.ICurrentUserService>(c => c.UserId == kid.Id);
            var controller = new ReadingsController(Mock.Of<MediatR.IMediator>(), sensors.Object, _db, new PermissionService(_db), current);

            var latest = (OkObjectResult)await controller.GetLatest();
            JsonSerializer.Serialize(latest.Value).Should().Contain("Mine").And.NotContain("Theirs");
            (await controller.GetByDevice("Theirs")).Should().BeOfType<NotFoundObjectResult>();
            (await controller.GetByDevice("Mine")).Should().BeOfType<OkObjectResult>();
            mine.Should().NotBeNull();
        }

        [Fact]
        public async Task A_child_sees_smoke_and_leak_from_every_room_and_nothing_else()
        {
            var kid = Person("kid", _childRole, _roomOne);
            Thing("Detector", _roomTwo, "Smoke");
            Thing("Garage Water Leak Sensor", null);
            Thing("Hall PIR", _roomTwo, "Motion");
            Thing("Thermometer", _roomTwo, "Temperature");
            var sensors = new Mock<ISensorReadingRepository>();
            sensors.Setup(s => s.GetLatestByDeviceAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Guid id, CancellationToken _) => new SensorReading(id, 1, "x"));
            var current = Mock.Of<IoTendra.Application.Interfaces.ICurrentUserService>(c => c.UserId == kid.Id);
            var controller = new ReadingsController(Mock.Of<MediatR.IMediator>(), sensors.Object, _db, new PermissionService(_db), current);

            var result = (OkObjectResult)await controller.GetSafety();
            var items = JsonSerializer.SerializeToElement(result.Value).EnumerateArray()
                .Select(i => $"{i.GetProperty("DeviceName")}|{i.GetProperty("Kind")}|{i.GetProperty("Room")}").ToList();

            items.Should().BeEquivalentTo("Detector|smoke|Two", "Garage Water Leak Sensor|leak|");
        }

        // ---- admins

        private Task<UpdateUserCommandResponse> ChangeRole(User actor, User target, Role to) =>
            new UpdateUserCommandHandler(_db, Mock.Of<IAuditLogRepository>())
                .Handle(new UpdateUserCommand(target.Id, to.Id, null, actor.Id), default);

        private Task<DeleteUserCommandResponse> Delete(User actor, User target) =>
            new DeleteUserCommandHandler(_db, Mock.Of<IAuditLogRepository>())
                .Handle(new DeleteUserCommand(target.Id, actor.Id), default);

        [Fact]
        public async Task A_second_admin_can_be_made_and_changed_back()
        {
            var first = Person("first", _adminRole);
            var second = Person("second", _adultRole);

            (await ChangeRole(first, second, _adminRole)).Success.Should().BeTrue();
            (await ChangeRole(first, second, _adultRole)).Success.Should().BeTrue();
        }

        [Fact]
        public async Task Own_account_and_last_admin_are_protected_and_no_name_is_special()
        {
            var builtIn = Person("admin", _adminRole);
            var only = Person("only", _adminRole);

            (await ChangeRole(only, only, _adultRole)).Success.Should().BeFalse();
            (await Delete(only, only)).Success.Should().BeFalse();
            // Protection goes by what someone is, not by being called "admin".
            (await ChangeRole(only, builtIn, _adultRole)).Success.Should().BeTrue();
            (await Delete(only, builtIn)).Success.Should().BeTrue();
        }

        [Fact]
        public async Task The_last_active_admin_is_kept_even_if_another_has_not_activated()
        {
            var active = Person("active", _adminRole);
            Person("pending", _adminRole, active: false);
            var actor = Person("actor", _adultRole);

            (await ChangeRole(actor, active, _adultRole)).Success.Should().BeFalse();
            (await Delete(actor, active)).Success.Should().BeFalse();
        }
    }
}
