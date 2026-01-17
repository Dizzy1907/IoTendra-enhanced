using System.Net;
using System.Net.Mail;
using IoTendra.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Threading.Tasks;

namespace IoTendra.Infrastructure.Services
{
    public record SmtpSettings(
        string Host,
        int Port,
        string FromEmail,
        string FromPassword,
        bool EnableSsl,
        string SupportRecipient
    );

    public class EmailService : IEmailService
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<EmailService> _logger;
        private readonly IEmailTemplateRenderer _templateRenderer;

        public EmailService(
            IConfiguration configuration,
            ILogger<EmailService> logger,
            IEmailTemplateRenderer templateRenderer)
        {
            _configuration = configuration;
            _logger = logger;
            _templateRenderer = templateRenderer;
        }

        private SmtpSettings? GetSmtpSettings()
        {
            var host = _configuration["Email:SmtpHost"];
            var port = int.Parse(_configuration["Email:SmtpPort"] ?? "587");
            var fromEmail = _configuration["Email:FromEmail"];
            var fromPassword = _configuration["Email:FromPassword"];
            var enableSsl = bool.Parse(_configuration["Email:EnableSsl"] ?? "true");
            var supportRecipient = _configuration["Email:SupportRecipient"] ?? "iotendra@example.com";

            if (string.IsNullOrEmpty(fromEmail) || string.IsNullOrEmpty(fromPassword))
            {
                return null;
            }

            return new SmtpSettings(host!, port, fromEmail, fromPassword, enableSsl, supportRecipient);
        }

        private SmtpClient CreateSmtpClient(SmtpSettings settings)
        {
            return new SmtpClient(settings.Host, settings.Port)
            {
                Credentials = new NetworkCredential(settings.FromEmail, settings.FromPassword),
                EnableSsl = settings.EnableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false
            };
        }

        public async Task SendActivationCodeAsync(string email, string userName, string activationCode)
        {
            try
            {
                var settings = GetSmtpSettings();
                if (settings == null)
                {
                    _logger.LogWarning("Email configuration missing - activation code cannot be sent");
                    throw new InvalidOperationException("Email service not configured");
                }

                using var client = CreateSmtpClient(settings);

                var mailMessage = new MailMessage
                {
                    From = new MailAddress(settings.FromEmail, "IoTendra"),
                    Subject = "IoTendra Aktivasyon Kodu",
                    Body = _templateRenderer.RenderActivationEmail(userName, activationCode),
                    IsBodyHtml = true
                };

                mailMessage.To.Add(email);

                await client.SendMailAsync(mailMessage);

                _logger.LogInformation("Activation email sent successfully");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send activation email");
                throw;
            }
        }

        public async Task SendSupportEmailAsync(string userEmail, string title, string message)
        {
            try
            {
                var settings = GetSmtpSettings();
                if (settings == null)
                {
                    _logger.LogWarning("Email configuration missing - support ticket cannot be sent");
                    throw new InvalidOperationException("Email service not configured");
                }

                using var client = CreateSmtpClient(settings);

                // 1. Send Ticket to Support Team
                var mailMessage = new MailMessage
                {
                    From = new MailAddress(settings.FromEmail, "IoTendra Support System"),
                    Subject = $"[New Ticket] {title}",
                    Body = _templateRenderer.RenderSupportTicket(userEmail, title, message),
                    IsBodyHtml = true
                };

                mailMessage.To.Add(settings.SupportRecipient);
                mailMessage.ReplyToList.Add(new MailAddress(userEmail));

                await client.SendMailAsync(mailMessage);
                _logger.LogInformation("Support email sent successfully");

                // 2. Send Confirmation to User
                var confirmationMessage = new MailMessage
                {
                    From = new MailAddress(settings.FromEmail, "IoTendra Support"),
                    Subject = "We've received your ticket - IoTendra Support",
                    Body = _templateRenderer.RenderSupportConfirmation(title),
                    IsBodyHtml = true
                };
                confirmationMessage.To.Add(userEmail);
                await client.SendMailAsync(confirmationMessage);
                _logger.LogInformation("Confirmation email sent to user");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send support email");
                throw;
            }
        }

        public async Task SendAlarmEmailAsync(string email, string ruleName, string message, double value)
        {
            try
            {
                var settings = GetSmtpSettings();
                if (settings == null)
                {
                    _logger.LogWarning("Email configuration missing - alarm email cannot be sent");
                    return;
                }

                using var client = CreateSmtpClient(settings);

                var mailMessage = new MailMessage
                {
                    From = new MailAddress(settings.FromEmail, "IoTendra Alarm System"),
                    Subject = $"🚨 ALARM: {ruleName}",
                    Body = _templateRenderer.RenderAlarmEmail(ruleName, message, value),
                    IsBodyHtml = true
                };

                mailMessage.To.Add(email);

                await client.SendMailAsync(mailMessage);
                _logger.LogInformation("Alarm email sent successfully to {Email}", email);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send alarm email");
                // Don't throw - alarm email failure shouldn't break the alarm flow
            }
        }
    }
}