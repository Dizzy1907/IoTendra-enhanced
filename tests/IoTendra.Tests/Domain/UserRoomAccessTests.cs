using IoTendra.Domain.Entities;
using FluentAssertions;

namespace IoTendra.Tests.Domain
{
    public class UserRoomAccessTests
    {
        private static User NewUser() => new("kid", "kid@example.com", Guid.NewGuid());

        [Fact]
        public void New_user_has_no_rooms() => NewUser().GetAllowedRoomIds().Should().BeEmpty();

        [Fact]
        public void Admin_choice_is_stored_and_can_be_cleared()
        {
            var room = Guid.NewGuid();
            var user = NewUser();
            user.UpdatePreferences("{\"accent\":\"sage\"}");
            user.SetAllowedRoomIds(new[] { room.ToString() });
            user.GetAllowedRoomIds().Should().Equal(room);
            user.Preferences.Should().Contain("sage");

            user.SetAllowedRoomIds(Array.Empty<string>());
            user.GetAllowedRoomIds().Should().BeEmpty();
        }

        [Theory]
        [InlineData("{\"allowedRoomIds\":[\"11111111-1111-1111-1111-111111111111\"],\"accent\":\"sky\"}")]
        [InlineData("{\"accent\":\"sky\"}")]
        [InlineData("\"junk\"")]
        [InlineData("not json")]
        public void User_cannot_change_own_rooms(string sent)
        {
            var room = Guid.NewGuid();
            var user = NewUser();
            user.SetAllowedRoomIds(new[] { room.ToString() });
            user.UpdateOwnPreferences(sent);
            user.GetAllowedRoomIds().Should().Equal(room);
        }

        [Fact]
        public void User_without_rooms_cannot_give_themself_rooms()
        {
            var user = NewUser();
            user.UpdateOwnPreferences("{\"allowedRoomIds\":[\"11111111-1111-1111-1111-111111111111\"]}");
            user.GetAllowedRoomIds().Should().BeEmpty();
        }
    }
}
