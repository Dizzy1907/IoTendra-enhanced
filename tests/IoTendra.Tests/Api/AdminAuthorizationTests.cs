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
            { typeof(DevicesController), nameof(DevicesController.Assign) },
            { typeof(DevicesController), nameof(DevicesController.Unassign) },
            { typeof(DevicesController), nameof(DevicesController.Rename) },
            { typeof(DevicesController), nameof(DevicesController.UpdateSensorType) },
        };

        private static IEnumerable<string?> Roles(Type controller, string action) =>
            controller.GetMethod(action)!.GetCustomAttributes<AuthorizeAttribute>().Select(a => a.Roles);

        [Theory]
        [MemberData(nameof(AdminOnly))]
        public void Admin_only_actions_require_Admin_role(Type controller, string action) =>
            Roles(controller, action).Should().Contain("Admin");

        [Theory]
        [InlineData(typeof(DevicesController), nameof(DevicesController.Control))]
        [InlineData(typeof(DevicesController), nameof(DevicesController.GetAll))]
        [InlineData(typeof(SubAccountController), nameof(SubAccountController.GetSubAccounts))]
        public void Shared_actions_stay_open_to_every_role(Type controller, string action) =>
            Roles(controller, action).Should().BeEmpty();
    }
}
