using FluentAssertions;
using IoTendra.Api.Controllers;
using IoTendra.Application.DTOs;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Exceptions;
using ValidationException = IoTendra.Application.Common.Exceptions.ValidationException;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Features.Auth.Commands.Login;
using IoTendra.Domain.Entities;
using IoTendra.Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace IoTendra.Tests.Application
{
    public class AuthHardeningTests : IDisposable
    {
        private static readonly DateTime T = new(2026, 12, 2, 12, 0, 0, DateTimeKind.Utc);
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly ApplicationDbContext _db;

        public AuthHardeningTests()
        {
            _connection.Open();
            _db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(_connection).Options);
            _db.Database.EnsureCreated();
        }

        public void Dispose() { _db.Dispose(); _connection.Dispose(); }

        [Fact]
        public void Five_failures_lock_the_key_for_15_minutes_and_a_success_clears_it()
        {
            var attempts = new FailedAttempts();
            for (var i = 0; i < 5; i++)
            {
                attempts.IsLocked("a@b.c", T).Should().BeFalse();
                attempts.Failed("A@b.c", T); // the key is not case sensitive
            }
            attempts.IsLocked("a@b.c", T.AddMinutes(14)).Should().BeTrue();
            attempts.IsLocked("a@b.c", T.AddMinutes(16)).Should().BeFalse();

            attempts.Failed("x", T);
            attempts.Clear("x");
            for (var i = 0; i < 4; i++) attempts.Failed("x", T);
            attempts.IsLocked("x", T).Should().BeFalse("the earlier failure was cleared");
        }

        [Fact]
        public async Task Seeding_again_does_not_reset_the_admin_password()
        {
            await DatabaseSeeder.SeedAdminUserAsync(_db, "First-pass1");
            var admin = _db.Users.Single(u => u.UserName == "admin");
            admin.SetPassword("changed-by-the-owner");
            await _db.SaveChangesAsync();

            await DatabaseSeeder.SeedAdminUserAsync(_db, null);

            _db.Users.Single(u => u.UserName == "admin").PasswordHash.Should().Be("changed-by-the-owner");
        }

        [Fact]
        public async Task The_first_admin_needs_a_strong_password_from_the_settings()
        {
            foreach (var weak in new[] { null, "", "123456" })
                await FluentActions.Awaiting(() => DatabaseSeeder.SeedAdminUserAsync(_db, weak)).Should().ThrowAsync<InvalidOperationException>();
            _db.Users.Should().BeEmpty();
        }

        [Fact]
        public async Task Someone_who_takes_the_name_admin_is_not_made_an_admin()
        {
            await DatabaseSeeder.SeedAdminUserAsync(_db, "First-pass1");
            var owner = _db.Users.Single(u => u.UserName == "admin");
            owner.UpdateProfile("owner", null, null);
            var child = new User("admin", "kid@example.com", _db.Roles.First(r => r.Type == RoleType.Child).Id);
            _db.Users.Add(child);
            await _db.SaveChangesAsync();

            await DatabaseSeeder.SeedAdminUserAsync(_db, "First-pass1");

            _db.Users.Single(u => u.Email == "kid@example.com").RoleId.Should().Be(child.RoleId);
            _db.Users.Should().HaveCount(2);
        }

        private LoginCommandHandler Handler(Mock<IPasswordHasher> hasher) =>
            new(_db, hasher.Object, Mock.Of<IJwtTokenGenerator>(), Mock.Of<IAuditLogRepository>(), NullLogger<LoginCommandHandler>.Instance);

        private static System.Security.Claims.ClaimsPrincipal Token(User user, string role) => new(new System.Security.Claims.ClaimsIdentity(new[]
        {
            new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, user.Id.ToString()),
            new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Role, role),
            new System.Security.Claims.Claim(IoTendra.Application.Common.PasswordStamp.Claim, IoTendra.Application.Common.PasswordStamp.Of(user.PasswordHash)),
        }));

        [Fact]
        public async Task A_token_stops_working_when_its_user_is_disabled_deleted_or_changes_role()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            var user = new User("tok", "tok@example.com", role.Id);
            user.SetPassword("hash");
            _db.Roles.Add(role);
            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, Token(user, "Adult"))).Should().BeTrue();
            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, Token(user, "Admin"))).Should().BeFalse("the role changed");

            var before = Token(user, "Adult");
            user.ChangePassword("another-hash");
            await _db.SaveChangesAsync();
            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, before)).Should().BeFalse("the password changed");

            user.ToggleStatus(false);
            await _db.SaveChangesAsync();
            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, Token(user, "Adult"))).Should().BeFalse("disabled");

            _db.Users.Remove(user);
            await _db.SaveChangesAsync();
            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, Token(user, "Adult"))).Should().BeFalse("deleted");
        }

        [Fact]
        public async Task A_custom_role_keeps_the_access_of_the_kind_it_works_like()
        {
            var role = new Role("Grandma", RoleType.Adult, "adult");
            var user = new User("gran", "gran@example.com", role.Id);
            user.SetPassword("hash");
            _db.Roles.Add(role);
            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            // The token says Adult (what it works like), so renaming the role does not log her out.
            role.UpdateDetails("Nana", null);
            await _db.SaveChangesAsync();
            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, Token(user, "Adult"))).Should().BeTrue();

            role.ChangeType(RoleType.Child);
            await _db.SaveChangesAsync();
            (await IoTendra.Api.Services.TokenUserCheck.StillValidAsync(_db, Token(user, "Adult"))).Should().BeFalse("it now works like Child");

            role.ChangeType(RoleType.Admin);
            role.Type.Should().Be(RoleType.Child, "no role can be changed into Admin");
        }

        [Fact]
        public void A_leak_sensor_named_smoke_is_still_a_leak()
        {
            var device = new Device("Smoke Room Water Sensor", "s", "t", DeviceType.Sensor, sensorType: "Leak");
            IoTendra.Application.Common.AlarmAudience.IsSmoke(device).Should().BeFalse();
            IoTendra.Application.Common.AlarmAudience.IsSmoke(new Device("Hall", "s", "t", DeviceType.Sensor, sensorType: "Smoke")).Should().BeTrue();
        }

        [Fact]
        public async Task A_rule_must_point_at_a_device_that_exists_unless_it_is_a_system_action()
        {
            _db.Devices.Add(new Device("Fan", "s", "t", DeviceType.Actuator));
            await _db.SaveChangesAsync();

            await IoTendra.Application.Features.Rules.ActionDeviceCheck.EnsureAsync(_db, "Fan", default);
            await IoTendra.Application.Features.Rules.ActionDeviceCheck.EnsureAsync(_db, "System", default);
            await IoTendra.Application.Features.Rules.ActionDeviceCheck.EnsureAsync(_db, "SystemAlert", default);
            await FluentActions.Awaiting(() => IoTendra.Application.Features.Rules.ActionDeviceCheck.EnsureAsync(_db, "Fn", default))
                .Should().ThrowAsync<ValidationException>();
        }

        [Theory]
        [InlineData("Value > 30", true)]
        [InlineData("Value <= -2.5", true)]
        [InlineData("Value = 1", true)]
        [InlineData("NoData > 5", true)]
        [InlineData("SpikePercent > 20", false)]
        [InlineData("Value > 1 || System.Environment.Exit(1) == 0", false)]
        [InlineData("Value > Value", false)]
        [InlineData("", false)]
        public void A_rule_condition_is_a_limit_on_the_value_or_a_no_data_time(string condition, bool valid) =>
            IoTendra.Application.Features.Rules.RuleCondition.IsValid(condition).Should().Be(valid);

        [Fact]
        public async Task An_unknown_user_costs_the_same_password_check_as_a_wrong_password()
        {
            var hasher = new Mock<IPasswordHasher>();
            hasher.Setup(h => h.Hash(It.IsAny<string>())).Returns("dummy-hash");
            hasher.Setup(h => h.Verify(It.IsAny<string>(), It.IsAny<string>())).Returns(false);

            var act = () => Handler(hasher).Handle(new LoginCommand("nobody-" + Guid.NewGuid(), "x", null), default);

            await act.Should().ThrowAsync<UnauthorizedException>();
            hasher.Verify(h => h.Verify(It.IsAny<string>(), It.IsAny<string>()), Times.Once);
        }

        [Fact]
        public async Task Five_wrong_passwords_lock_the_account_even_for_the_right_password()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            var user = new User("lock_" + Guid.NewGuid().ToString("N")[..8], "lock@example.com", role.Id);
            user.SetPassword("hash");
            _db.Roles.Add(role);
            _db.Users.Add(user);
            await _db.SaveChangesAsync();
            var hasher = new Mock<IPasswordHasher>();
            hasher.Setup(h => h.Hash(It.IsAny<string>())).Returns("dummy-hash");
            hasher.Setup(h => h.Verify("wrong", It.IsAny<string>())).Returns(false);
            hasher.Setup(h => h.Verify("right", "hash")).Returns(true);
            var handler = Handler(hasher);

            for (var i = 0; i < 5; i++)
                await FluentActions.Awaiting(() => handler.Handle(new LoginCommand(user.UserName, "wrong", null, "1.1.1.1"), default)).Should().ThrowAsync<UnauthorizedException>();
            var locked = () => handler.Handle(new LoginCommand(user.UserName, "right", null, "1.1.1.1"), default);

            (await locked.Should().ThrowAsync<UnauthorizedException>()).WithMessage("*Too many*");
            // The attacker's address is locked, not the person: the owner, from home, still gets in.
            await FluentActions.Awaiting(() => handler.Handle(new LoginCommand(user.UserName, "right", null, "2.2.2.2"), default)).Should().NotThrowAsync();
        }

        private AuthController Auth(IEmailService? email = null) => new(Mock.Of<MediatR.IMediator>(), _db, email ?? Mock.Of<IEmailService>(), NullLogger<AuthController>.Instance,
            Mock.Of<IPasswordHasher>(), Mock.Of<IPasswordValidator>()) { ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() } };

        private static string Body(IActionResult result) => System.Text.Json.JsonSerializer.Serialize(((ObjectResult)result).Value);

        [Fact]
        public async Task Activation_answers_the_same_for_an_unknown_email_an_active_account_and_a_waiting_one()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            var active = new User("act", "act@example.com", role.Id);
            active.SetPassword("hash");
            _db.Roles.Add(role);
            _db.Users.AddRange(active, new User("wait", "wait@example.com", role.Id));
            await _db.SaveChangesAsync();
            var auth = Auth();

            var unknown = Body(await auth.InitiateActivation(new InitiateActivationRequest { Email = "nobody@example.com" }));

            Body(await auth.InitiateActivation(new InitiateActivationRequest { Email = "act@example.com" })).Should().Be(unknown);
            Body(await auth.InitiateActivation(new InitiateActivationRequest { Email = "wait@example.com" })).Should().Be(unknown);
        }

        [Fact]
        public async Task An_email_is_found_whatever_its_capital_letters_on_any_computer()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            _db.Roles.Add(role);
            _db.Users.Add(new User("ilker", "ilker@example.com", role.Id)); // a Turkish computer lowers "I" to a dotless "ı"
            await _db.SaveChangesAsync();
            var email = new Mock<IEmailService>();

            await Auth(email.Object).InitiateActivation(new InitiateActivationRequest { Email = "ILKER@example.com" });

            email.Verify(e => e.SendActivationCodeAsync("ilker@example.com", "ilker", It.IsAny<string>()), Times.Once);
        }

        [Fact]
        public async Task Five_wrong_activation_codes_lock_that_address_even_for_the_right_code()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            var email = $"code-{Guid.NewGuid():N}@example.com";
            var waiting = new User("code", email, role.Id);
            waiting.SetActivationCode("123456", DateTime.UtcNow.AddMinutes(15));
            _db.Roles.Add(role);
            _db.Users.Add(waiting);
            await _db.SaveChangesAsync();
            var auth = Auth();

            for (var i = 0; i < 5; i++)
                (await auth.CompleteActivation(new CompleteActivationRequest { Email = email, Code = "000000", NewPassword = "x" })).Should().BeOfType<BadRequestObjectResult>();

            Body(await auth.CompleteActivation(new CompleteActivationRequest { Email = email, Code = "123456", NewPassword = "x" })).Should().Contain("Too many");
        }

        [Fact]
        public async Task You_change_your_password_only_with_the_current_one_and_a_strong_new_one()
        {
            var role = new Role("Admin", RoleType.Admin, "admin");
            var user = new User("pw", "pw@example.com", role.Id);
            var hasher = new IoTendra.Infrastructure.Services.BcryptPasswordHasher();
            var rules = new IoTendra.Infrastructure.Services.PasswordValidator();
            user.SetPassword(hasher.Hash("123456"));
            _db.Roles.Add(role);
            _db.Users.Add(user);
            await _db.SaveChangesAsync();
            var profile = Profile(user);
            Task<IActionResult> Change(string current, string next) =>
                profile.ChangePassword(new ChangePasswordRequest { CurrentPassword = current, NewPassword = next }, hasher, rules, Mock.Of<IJwtTokenGenerator>());

            (await Change("123456", "short")).Should().BeOfType<BadRequestObjectResult>("the new one is weak");
            (await Change("wrong", "Better-pass1")).Should().BeOfType<BadRequestObjectResult>("not 401, which would sign the person out");
            hasher.Verify("123456", user.PasswordHash!).Should().BeTrue();

            (await Change("123456", "Better-pass1")).Should().BeOfType<OkObjectResult>();
            hasher.Verify("Better-pass1", user.PasswordHash!).Should().BeTrue();

            for (var i = 0; i < 5; i++) await Change("wrong", "Other-pass1");
            Body(await Change("Better-pass1", "Other-pass1")).Should().Contain("Too many");
        }

        [Fact]
        public async Task A_scene_hidden_from_a_role_cannot_be_deleted_by_it()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            var user = new User("sc", "sc@example.com", role.Id);
            var scene = new SmartScene("Secret", "Hall", SceneTemplateType.Custom, Guid.Empty, "ON", "");
            scene.UpdateAllowedRoles(new[] { Guid.NewGuid() });
            _db.Roles.Add(role);
            _db.Users.Add(user);
            _db.SmartScenes.Add(scene);
            await _db.SaveChangesAsync();
            var controller = new SmartScenesController(Mock.Of<MediatR.IMediator>()) { ControllerContext = Profile(user).ControllerContext };

            (await controller.Delete(scene.Id, _db)).Should().BeOfType<NotFoundResult>();
        }

        private ProfileController Profile(User user) => new(_db, Mock.Of<Microsoft.AspNetCore.Hosting.IWebHostEnvironment>())
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext
            {
                User = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity(new[] { new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, user.Id.ToString()) }))
            } }
        };

        [Fact]
        public async Task Renaming_yourself_to_a_taken_name_is_a_conflict_not_a_server_error()
        {
            var role = new Role("Adult", RoleType.Adult, "adult");
            var a = new User("alice", "alice@example.com", role.Id);
            var b = new User("bob", "bob@example.com", role.Id);
            a.SetPassword("h");
            b.SetPassword("h");
            _db.Roles.Add(role);
            _db.Users.AddRange(a, b);
            await _db.SaveChangesAsync();
            var profile = Profile(b);

            (await profile.UpdateProfile(new UpdateProfileRequest { UserName = "alice" })).Should().BeOfType<ConflictObjectResult>();
            (await profile.UpdateProfile(new UpdateProfileRequest { UserName = new string('x', 101) })).Should().BeOfType<BadRequestObjectResult>();
        }
    }
}
