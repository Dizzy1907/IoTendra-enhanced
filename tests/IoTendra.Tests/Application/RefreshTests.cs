using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using FluentAssertions;
using IoTendra.Api.Controllers;
using IoTendra.Api.Services;
using IoTendra.Application.Common.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace IoTendra.Tests.Application
{
    public class RefreshTests
    {
        private static readonly JwtService Jwt = new(new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            { ["Jwt:Key"] = new string('k', 40), ["Jwt:Issuer"] = "i", ["Jwt:Audience"] = "a" }).Build());

        private static IActionResult Refresh(long? signedInAt)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()), new(ClaimTypes.Email, "a@b.c"),
                new(ClaimTypes.Name, "a"), new(ClaimTypes.Role, "Admin"), new("pwd", "stamp"),
            };
            if (signedInAt != null) claims.Add(new("sid_iat", signedInAt.ToString()!));
            var controller = new AuthController(Mock.Of<MediatR.IMediator>(), Mock.Of<IApplicationDbContext>(), Mock.Of<IEmailService>(),
                NullLogger<AuthController>.Instance, Mock.Of<IPasswordHasher>(), Mock.Of<IPasswordValidator>())
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "t")) } }
            };
            return controller.Refresh(Jwt);
        }

        private static long Ago(int days) => DateTimeOffset.UtcNow.AddDays(-days).ToUnixTimeSeconds();

        [Fact]
        public void A_session_under_30_days_old_is_renewed_and_keeps_its_start()
        {
            var start = Ago(1);
            var ok = Refresh(start).Should().BeOfType<OkObjectResult>().Subject;
            var token = (string)ok.Value!.GetType().GetProperty("token")!.GetValue(ok.Value)!;
            new JwtSecurityTokenHandler().ReadJwtToken(token).Claims.Single(c => c.Type == "sid_iat").Value.Should().Be(start.ToString());
        }

        [Fact]
        public void A_session_over_30_days_old_is_refused() => Refresh(Ago(31)).Should().BeOfType<UnauthorizedResult>();

        [Fact]
        public void A_token_with_no_start_time_is_refused() => Refresh(null).Should().BeOfType<UnauthorizedResult>();
    }
}
