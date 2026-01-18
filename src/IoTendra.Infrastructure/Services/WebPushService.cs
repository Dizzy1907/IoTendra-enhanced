using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using IoTendra.Application.Common.Interfaces;
using WebPush;

namespace IoTendra.Infrastructure.Services
{
    public class WebPushService : IWebPushService
    {
        private readonly IApplicationDbContext _context;
        private readonly IConfiguration _configuration;
        private readonly ILogger<WebPushService> _logger;
        private readonly WebPushClient _pushClient;
        private readonly bool _isConfigured;
        private readonly VapidDetails? _vapidDetails;

        public WebPushService(
            IApplicationDbContext context,
            IConfiguration configuration,
            ILogger<WebPushService> logger)
        {
            _context = context;
            _configuration = configuration;
            _logger = logger;
            _pushClient = new WebPushClient();

            var publicKey = _configuration["WebPush:PublicKey"];
            var privateKey = _configuration["WebPush:PrivateKey"];
            var subject = _configuration["WebPush:Subject"] ?? "mailto:iotendra@example.com";

            if (!string.IsNullOrEmpty(publicKey) && !string.IsNullOrEmpty(privateKey))
            {
                _vapidDetails = new VapidDetails(subject, publicKey, privateKey);
                _isConfigured = true;
                _logger.LogInformation("Web Push service initialized successfully");
            }
            else
            {
                _isConfigured = false;
                _logger.LogWarning("Web Push VAPID keys not configured. Web Push functionality disabled.");
            }
        }

        public async Task SendNotificationAsync(Guid userId, string title, string message, string type)
        {
            if (!_isConfigured)
            {
                _logger.LogWarning("Web Push not sent - VAPID keys not configured");
                return;
            }

            var subscriptions = await _context.PushSubscriptions
                .Where(p => p.UserId == userId)
                .ToListAsync();

            if (!subscriptions.Any())
            {
                _logger.LogDebug("No push subscriptions found for user {UserId}", userId);
                return;
            }

            var payload = System.Text.Json.JsonSerializer.Serialize(new
            {
                title,
                body = message,
                icon = "/assets/icons/icon-192x192.png",
                badge = "/assets/icons/badge-72x72.png",
                tag = type,
                data = new { type, timestamp = DateTime.UtcNow }
            });

            foreach (var subscription in subscriptions)
            {
                await SendPushAsync(subscription, payload);
            }
        }

        public async Task SendNotificationToAllAsync(string title, string message, string type)
        {
            if (!_isConfigured)
            {
                _logger.LogWarning("Web Push not sent - VAPID keys not configured");
                return;
            }

            var subscriptions = await _context.PushSubscriptions.ToListAsync();

            if (!subscriptions.Any())
            {
                _logger.LogDebug("No push subscriptions found");
                return;
            }

            var payload = System.Text.Json.JsonSerializer.Serialize(new
            {
                title,
                body = message,
                icon = "/assets/icons/icon-192x192.png",
                badge = "/assets/icons/badge-72x72.png",
                tag = type,
                data = new { type, timestamp = DateTime.UtcNow }
            });

            foreach (var subscription in subscriptions)
            {
                await SendPushAsync(subscription, payload);
            }
        }

        private async Task SendPushAsync(Domain.Entities.PushSubscription subscription, string payload)
        {
            try
            {
                var pushSubscription = new PushSubscription(
                    subscription.Endpoint,
                    subscription.P256dh,
                    subscription.Auth);

                await _pushClient.SendNotificationAsync(pushSubscription, payload, _vapidDetails);

                subscription.MarkAsUsed();
                _context.MarkAsModified(subscription);
                await _context.SaveChangesAsync(default);

                _logger.LogDebug("Web Push sent to endpoint: {Endpoint}", subscription.Endpoint);
            }
            catch (WebPushException ex) when (ex.StatusCode == System.Net.HttpStatusCode.Gone ||
                                               ex.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                // Subscription is no longer valid, remove it
                _logger.LogWarning("Push subscription expired, removing: {Endpoint}", subscription.Endpoint);
                _context.PushSubscriptions.Remove(subscription);
                await _context.SaveChangesAsync(default);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send Web Push notification to {Endpoint}", subscription.Endpoint);
                // Don't throw - Web Push failure shouldn't break the notification flow
            }
        }
    }
}
