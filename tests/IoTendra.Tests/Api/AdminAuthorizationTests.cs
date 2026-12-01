using System.Reflection;
using FluentAssertions;
using IoTendra.Api.Controllers;
using Microsoft.AspNetCore.Authorization;

namespace IoTendra.Tests.Api
{
    /// Admin-only endpoints must carry [Authorize(Roles = "Admin")]; the JWT role claim is the role name.
    public class AdminAuthorizationTests
    {
        public static TheoryData<Type, string> AdminOnly => new()
        {
            { typeof(SecurityController), nameof(SecurityController.GetSecurityEmails) },
            { typeof(SecurityController), nameof(SecurityController.AddSecurityEmail) },
            { typeof(SecurityController), nameof(SecurityController.RemoveSecurityEmail) },
            { typeof(SecurityController), nameof(SecurityController.CreateUser) },
            { typeof(SecurityController), nameof(SecurityController.GetUsers) },
            { typeof(SecurityController), nameof(SecurityController.GetRoles) },
            { typeof(SecurityController), nameof(SecurityController.GetLogs) },
            { typeof(SecurityController), nameof(SecurityController.DeleteUser) },
            { typeof(SecurityController), nameof(SecurityController.UpdateUser) },
            { typeof(SecurityController), nameof(SecurityController.GetUser) },
            { typeof(SubAccountController), nameof(SubAccountController.CreateSubAccount) },
            { typeof(SubAccountController), nameof(SubAccountController.UpdateSubAccount) },
            { typeof(SubAccountController), nameof(SubAccountController.DeleteSubAccount) },
            { typeof(SubAccountController), nameof(SubAccountController.SaveLayout) },
            { typeof(DevicesController), nameof(DevicesController.Register) },
            { typeof(DevicesController), nameof(DevicesController.Usage) },
            { typeof(DevicesController), nameof(DevicesController.Remove) },
            { typeof(DevicesController), nameof(DevicesController.Assign) },
            { typeof(DevicesController), nameof(DevicesController.Unassign) },
            { typeof(DevicesController), nameof(DevicesController.Rename) },
            { typeof(DevicesController), nameof(DevicesController.UpdateSensorType) },
            { typeof(RoleController), nameof(RoleController.Update) },
            { typeof(RoleController), nameof(RoleController.Delete) },
            { typeof(RulesController), nameof(RulesController.Create) },
            { typeof(RulesController), nameof(RulesController.Update) },
            { typeof(RulesController), nameof(RulesController.Delete) },
            { typeof(SmartScenesController), nameof(SmartScenesController.UpdateRoleAccess) },
            { typeof(SmartScenesController), nameof(SmartScenesController.GetDebug) },
            { typeof(RulesController), nameof(RulesController.GetAll) },
            { typeof(RoleController), nameof(RoleController.GetRooms) },
            { typeof(RoleController), nameof(RoleController.GetDevices) },
            { typeof(ReadingsController), nameof(ReadingsController.Create) },
        };

        private static IEnumerable<string?> Roles(Type controller, string action) =>
            controller.GetMethod(action)!.GetCustomAttributes<AuthorizeAttribute>().Select(a => a.Roles);

        [Theory]
        [MemberData(nameof(AdminOnly))]
        public void Admin_only_actions_require_Admin_role(Type controller, string action) =>
            Roles(controller, action).Should().Contain("Admin");

        [Theory]
        [InlineData(nameof(SmartScenesController.Create))]
        [InlineData(nameof(SmartScenesController.Update))]
        [InlineData(nameof(SmartScenesController.Delete))]
        public void Scene_changes_require_Admin_or_Adult(string action) =>
            Roles(typeof(SmartScenesController), action).Should().Contain("Admin,Adult");

        [Fact]
        public void Only_Admin_or_Adult_can_silence_the_buzzer() =>
            Roles(typeof(DashboardController), nameof(DashboardController.ClearBuzzer)).Should().Contain("Admin,Adult");

        [Theory]
        [InlineData(typeof(SmartScenesController), nameof(SmartScenesController.Toggle))]
        [InlineData(typeof(DevicesController), nameof(DevicesController.Control))]
        [InlineData(typeof(DevicesController), nameof(DevicesController.GetAll))]
        [InlineData(typeof(SubAccountController), nameof(SubAccountController.GetSubAccounts))]
        public void Shared_actions_stay_open_to_every_role(Type controller, string action) =>
            Roles(controller, action).Should().BeEmpty();
    }
}
