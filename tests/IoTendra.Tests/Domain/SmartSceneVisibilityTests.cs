using IoTendra.Domain.Entities;
using FluentAssertions;

namespace IoTendra.Tests.Domain
{
    public class SmartSceneVisibilityTests
    {
        [Fact]
        public void Admin_sees_a_scene_limited_to_another_role()
        {
            var admin = new Role("Admin", RoleType.Admin, "admin");
            var adult = new Role("Adult", RoleType.Adult, "adult");
            var child = new Role("Child", RoleType.Child, "child");
            var scene = new SmartScene("Night", "Hall", SceneTemplateType.Custom, Guid.Empty, "ACTIVATE", "");
            scene.UpdateAllowedRoles(new[] { child.Id });

            scene.IsVisibleTo(admin).Should().BeTrue();
            scene.IsVisibleTo(child).Should().BeTrue();
            scene.IsVisibleTo(adult).Should().BeFalse();
        }
    }
}
