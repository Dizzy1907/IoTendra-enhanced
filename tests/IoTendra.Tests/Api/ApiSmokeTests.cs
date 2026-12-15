using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace IoTendra.Tests.Api
{
    /// <summary>Starts the real app on a throw-away database (no broker, no jobs) and calls it like the web app does.</summary>
    public class ApiSmokeTests : IClassFixture<ApiSmokeTests.App>, IDisposable
    {
        public class App : WebApplicationFactory<Program>
        {
            private readonly string _db = Path.Combine(Path.GetTempPath(), $"smoke-{Guid.NewGuid():N}.db");
            private int _hosts;

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                builder.UseEnvironment("Development");
                // The app checks these two while starting, before the settings below apply. GitHub has no secrets file.
                builder.UseSetting("Jwt:Key", "test-key-test-key-test-key-test-key-1234");
                builder.UseSetting("Mqtt:Password", "unused");
                builder.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    // The factory starts the app twice: each start gets its own file, or they create the tables over each other.
                    ["ConnectionStrings:DefaultConnection"] = $"Data Source={_db}{Interlocked.Increment(ref _hosts)}",
                    ["Jwt:Key"] = "test-key-test-key-test-key-test-key-1234",
                    ["Mqtt:Password"] = "unused",
                    ["Admin:InitialPassword"] = "Smoke-test1",
                }));
                // No broker and no background jobs in a test.
                builder.ConfigureServices(s => { foreach (var d in s.Where(d => d.ServiceType == typeof(IHostedService)).ToList()) s.Remove(d); });
            }

            /// <summary>The app really listens on a free local port, so the test sees what a browser sees (the in-memory test server writes responses differently).</summary>
            public string BaseUrl { get; private set; } = "";

            protected override IHost CreateHost(IHostBuilder builder)
            {
                var testHost = builder.Build(); // the factory needs this one back
                builder.ConfigureWebHost(b => b.UseKestrel(o => o.Listen(System.Net.IPAddress.Loopback, 0)));
                var real = builder.Build();
                real.Start();
                BaseUrl = real.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.First();
                _real = real;
                testHost.Start();
                // Both apps share the factory's "started" signal, so Start() can return before this one is up.
                testHost.Services.GetRequiredService<IHostApplicationLifetime>().ApplicationStarted.WaitHandle.WaitOne(TimeSpan.FromSeconds(30));
                return testHost;
            }

            private IHost? _real;
            private string? _token;
            public async Task<string> TokenAsync(HttpClient http) => _token ??= await SignIn(http);
            private static async Task<string> SignIn(HttpClient http)
            {
                var r = await http.PostAsJsonAsync("/api/auth/login", new { username = "admin", password = "Smoke-test1" });
                var body = await r.Content.ReadAsStringAsync();
                r.StatusCode.Should().Be(HttpStatusCode.OK, body);
                return JsonDocument.Parse(body).RootElement.GetProperty("token").GetString()!;
            }

            protected override void Dispose(bool disposing)
            {
                _real?.Dispose();
                base.Dispose(disposing);
                Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
                foreach (var f in Directory.GetFiles(Path.GetTempPath(), Path.GetFileName(_db) + "*")) try { File.Delete(f); } catch { }
            }
        }

        private readonly HttpClient _http;
        private readonly App _app;
        public ApiSmokeTests(App app) { _app = app; _app.CreateClient(); _http = new HttpClient { BaseAddress = new Uri(app.BaseUrl) }; }
        public void Dispose() => _http.Dispose();

        private Task<string> AdminToken() => _app.TokenAsync(_http); // one sign-in for the whole run: login is rate limited

        private HttpRequestMessage Req(HttpMethod m, string url, string? token, HttpContent? body = null)
        {
            var q = new HttpRequestMessage(m, url) { Content = body };
            if (token != null) q.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            return q;
        }

        [Fact]
        public async Task Health_is_ok() =>
            (await _http.GetAsync("/health")).StatusCode.Should().Be(HttpStatusCode.OK);

        [Theory]
        [InlineData("/api/devices")]
        [InlineData("/api/rules")]
        [InlineData("/api/security/users")]
        [InlineData("/api/auditlogs/filter")]
        public async Task Protected_pages_need_a_token(string url) =>
            (await _http.GetAsync(url)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        [Fact]
        public async Task A_wrong_password_is_refused()
        {
            var r = await _http.PostAsJsonAsync("/api/auth/login", new { username = "admin", password = "wrong-password" });
            r.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }

        [Fact]
        public async Task Admin_can_sign_in_use_admin_pages_and_refresh_the_token()
        {
            var token = await AdminToken();
            (await _http.SendAsync(Req(HttpMethod.Get, "/api/devices", token))).StatusCode.Should().Be(HttpStatusCode.OK);
            (await _http.SendAsync(Req(HttpMethod.Get, "/api/security/users", token))).StatusCode.Should().Be(HttpStatusCode.OK);

            var refreshed = await _http.SendAsync(Req(HttpMethod.Post, "/api/auth/refresh", token, JsonContent.Create(new { })));
            refreshed.StatusCode.Should().Be(HttpStatusCode.OK);
            (await refreshed.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString().Should().NotBeNullOrEmpty();
        }

        [Fact]
        public async Task A_tampered_token_is_refused()
        {
            var token = await AdminToken();
            (await _http.SendAsync(Req(HttpMethod.Get, "/api/devices", token[..^3] + "abc"))).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }

        [Fact]
        public async Task A_text_file_named_png_is_not_accepted_as_a_picture()
        {
            var token = await AdminToken();
            var form = new MultipartFormDataContent { { new ByteArrayContent("<html>hi</html>"u8.ToArray()), "file", "x.png" } };
            (await _http.SendAsync(Req(HttpMethod.Post, "/api/profile/upload", token, form))).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Theory]
        [InlineData("/api/dashboard/stats")]
        [InlineData("/api/dashboard/recommendations")]
        public async Task Removed_fake_endpoints_stay_removed(string url)
        {
            var token = await AdminToken();
            (await _http.SendAsync(Req(HttpMethod.Get, url, token))).StatusCode.Should().Be(HttpStatusCode.NotFound);
        }
    }
}
