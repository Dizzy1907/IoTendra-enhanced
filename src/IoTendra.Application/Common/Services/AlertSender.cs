using System.Text.Json.Nodes;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace IoTendra.Application.Common.Services
{
    /// <summary>Sends an alert by email and text to the people who should get it.</summary>
    internal sealed class AlertSender(IApplicationDbContext context, IEmailService emailService, ISmsService smsService, ILogger logger)
    {
        public async Task SendAsync(Device? device, string ruleName, string message, double value, List<string> allowedMethods, CancellationToken cancellationToken, bool everyone = false)
        {
            var users = await context.Users.Include(u => u.UserRole).ToListAsync(cancellationToken);
            // Email and text can take seconds each. They run after this method returns: the MQTT listener calls us,
            // handles one message at a time, and must stay free for the next alarm and for device replies.
            var slow = new List<Func<Task>>();

            // A disabled user, or one who has not activated yet, gets nothing: the live alarm already skips them.
            foreach (var user in users.Where(u => u.State == UserState.Active && (everyone ? u.UserRole != null : AlarmAudience.CanReceive(u, device))))
            {
                var wants = WantedBy(user.Preferences);
                var email = user.Email;
                var phone = user.PhoneNumber;

                // Send Email if enabled, user has email, rule allows it, and global preference allows it
                if (allowedMethods.Contains("email") && !string.IsNullOrEmpty(email) && wants.Email)
                {
                    slow.Add(async () =>
                    {
                        try { await emailService.SendAlarmEmailAsync(email, ruleName, message, value); }
                        catch (Exception ex) { logger.LogWarning("Failed to send alarm email: {Error}", ex.Message); }
                    });
                }

                // Send SMS if enabled, user has phone number, rule allows it, and global preference allows it
                if (allowedMethods.Contains("sms") && !string.IsNullOrEmpty(phone) && wants.Sms)
                {
                    // Use the friendly message, truncated for SMS
                    var smsMessage = message.Length > 140 ? $"IoTendra: {message[..137]}..." : $"IoTendra: {message}";
                    slow.Add(async () =>
                    {
                        try { await smsService.SendAlarmSmsAsync(phone, smsMessage); }
                        catch (Exception ex) { logger.LogWarning("Failed to send alarm text: {Error}", ex.Message); }
                    });
                }

            }

            // Email and text use no database, so they may outlive this message's scope.
            // shortcut: all at once, not queued; add a queue if a large household hits the mail provider's limits.
            _ = Task.Run(() => Task.WhenAll(slow.Select(send => send())));
        }

        // The names are the ones the profile page saves (frontend/src/app/profile/notification-prefs.ts).
        private static (bool Email, bool Sms) WantedBy(string? preferencesJson)
        {
            JsonObject? saved = null;
            try { saved = JsonNode.Parse(preferencesJson ?? "{}") as JsonObject; }
            catch (System.Text.Json.JsonException) { }
            bool Flag(string key, bool otherwise) => saved?[key] is JsonValue v && v.TryGetValue(out bool b) ? b : otherwise;

            var on = Flag("notifications", true);
            return (on && Flag("notifyByEmail", true), on && Flag("notifyBySms", false));
        }
    }
}
