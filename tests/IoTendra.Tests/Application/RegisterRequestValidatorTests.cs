using IoTendra.Application.Features.Auth.Validators;
using FluentAssertions;

namespace IoTendra.Tests.Application
{
    public class RegisterRequestValidatorTests
    {
        private readonly RegisterRequestValidator _validator;

        public RegisterRequestValidatorTests()
        {
            _validator = new RegisterRequestValidator();
        }

        [Fact]
        public void Should_Have_Error_When_UserName_Is_Empty()
        {
            // Arrange
            var request = new RegisterRequest { UserName = "", Email = "test@test.com", Password = "123456" };

            // Act
            var result = _validator.Validate(request);

            // Assert
            result.IsValid.Should().BeFalse();
            result.Errors.Should().Contain(e => e.PropertyName == "UserName");
        }

        [Fact]
        public void Should_Have_Error_When_Email_Is_Invalid()
        {
            // Arrange
            var request = new RegisterRequest { UserName = "test", Email = "invalid-email", Password = "123456" };

            // Act
            var result = _validator.Validate(request);

            // Assert
            result.IsValid.Should().BeFalse();
            result.Errors.Should().Contain(e => e.PropertyName == "Email");
        }

        [Fact]
        public void Should_Have_Error_When_Password_Is_Too_Short()
        {
            // Arrange
            var request = new RegisterRequest { UserName = "test", Email = "test@test.com", Password = "123" };

            // Act
            var result = _validator.Validate(request);

            // Assert
            result.IsValid.Should().BeFalse();
            result.Errors.Should().Contain(e => e.PropertyName == "Password");
        }

        [Fact]
        public void Should_Not_Have_Error_When_Request_Is_Valid()
        {
            // Arrange
            var request = new RegisterRequest { UserName = "testuser", Email = "test@test.com", Password = "Str0ng!Passw0rd" };

            // Act
            var result = _validator.Validate(request);

            // Assert
            result.IsValid.Should().BeTrue();
        }
    }
}
