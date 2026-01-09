using System.Net;
using System.Net.Mail;
using IoTendra.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Threading.Tasks;

namespace IoTendra.Infrastructure.Services
{
    public class EmailService : IEmailService
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<EmailService> _logger;

        public EmailService(IConfiguration configuration, ILogger<EmailService> logger)
        {
            _configuration = configuration;
            _logger = logger;
        }

        public async Task SendActivationCodeAsync(string email, string userName, string activationCode)
        {
            try
            {
                var smtpHost = _configuration["Email:SmtpHost"];
                var smtpPort = int.Parse(_configuration["Email:SmtpPort"] ?? "587");
                var fromEmail = _configuration["Email:FromEmail"];
                var fromPassword = _configuration["Email:FromPassword"];
                var enableSsl = bool.Parse(_configuration["Email:EnableSsl"] ?? "true");

                if (string.IsNullOrEmpty(fromEmail) || string.IsNullOrEmpty(fromPassword))
                {
                    _logger.LogWarning("Email configuration missing - activation code cannot be sent");
                    // SECURITY: Never log activation codes, even in development
                    throw new InvalidOperationException("Email service not configured");
                }

                using var client = new SmtpClient(smtpHost, smtpPort)
                {
                    Credentials = new NetworkCredential(fromEmail, fromPassword),
                    EnableSsl = enableSsl,
                    DeliveryMethod = SmtpDeliveryMethod.Network,
                    UseDefaultCredentials = false
                };

                var mailMessage = new MailMessage
                {
                    From = new MailAddress(fromEmail, "IoTendra"),
                    Subject = "IoTendra Aktivasyon Kodu",
                    Body = $@"
                        <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;'>
                            <h2 style='color: #3b82f6;'>Merhaba {userName},</h2>
                            <p>IoTendra hesabınız için aktivasyon kodunuz:</p>
                            <div style='text-align: center; margin: 30px 0;'>
                                <span style='font-size: 32px; font-weight: bold; color: #3b82f6; background: #f1f5f9; padding: 20px 40px; border-radius: 8px; display: inline-block;'>{activationCode}</span>
                            </div>
                            <p style='color: #ef4444;'><strong>Bu kod 15 dakika içinde geçerliliğini yitirecektir.</strong></p>
                            <p>İyi günler,<br><strong>IoTendra Ekibi</strong></p>
                        </div>
                    ",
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
                var smtpHost = _configuration["Email:SmtpHost"];
                var smtpPort = int.Parse(_configuration["Email:SmtpPort"] ?? "587");
                var fromEmail = _configuration["Email:FromEmail"];
                var fromPassword = _configuration["Email:FromPassword"];
                var enableSsl = bool.Parse(_configuration["Email:EnableSsl"] ?? "true");
                var supportRecipient = "iotendra@example.com";

                if (string.IsNullOrEmpty(fromEmail) || string.IsNullOrEmpty(fromPassword))
                {
                    _logger.LogWarning("Email configuration missing - support ticket cannot be sent");
                    throw new InvalidOperationException("Email service not configured");
                }

                using var client = new SmtpClient(smtpHost, smtpPort)
                {
                    Credentials = new NetworkCredential(fromEmail, fromPassword),
                    EnableSsl = enableSsl,
                    DeliveryMethod = SmtpDeliveryMethod.Network,
                    UseDefaultCredentials = false
                };

                // 1. Send Ticket to Support Team
                var mailMessage = new MailMessage
                {
                    From = new MailAddress(fromEmail, "IoTendra Support System"),
                    Subject = $"[New Ticket] {title}",
                    Body = $@"
                        <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px;'>
                            <h2 style='color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 10px;'>New Support Request</h2>
                            <p><strong>User Email:</strong> {userEmail}</p>
                            <p><strong>Subject:</strong> {title}</p>
                            <div style='background: #f8fafc; padding: 15px; border-radius: 8px; margin-top: 20px; border-left: 4px solid #2563eb;'>
                                <p style='white-space: pre-wrap;'>{message}</p>
                            </div>
                            <hr style='margin-top: 30px; border: 0; border-top: 1px solid #e2e8f0;'>
                            <p style='font-size: 11px; color: #94a3b8;'>Internal notification from IoTendra Dashboard.</p>
                        </div>
                    ",
                    IsBodyHtml = true
                };

                mailMessage.To.Add(supportRecipient);
                mailMessage.ReplyToList.Add(new MailAddress(userEmail));

                await client.SendMailAsync(mailMessage);
                _logger.LogInformation("Support email sent successfully");

                // 2. Send Confirmation to User
                var confirmationMessage = new MailMessage
                {
                    From = new MailAddress(fromEmail, "IoTendra Support"),
                    Subject = "We've received your ticket - IoTendra Support",
                    Body = $@"
                        <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 30px; border-radius: 16px; background-color: #ffffff;'>
                            <div style='text-align: center; margin-bottom: 30px;'>
                                <h2 style='color: #2563eb; margin-top: 0;'>Ticket Received!</h2>
                                <p style='color: #64748b; font-size: 16px;'>Hello, we've got your message and we're on it.</p>
                            </div>
                            
                            <div style='background: #f1f5f9; padding: 20px; border-radius: 12px; margin-bottom: 30px;'>
                                <p style='margin-top: 0; color: #475569; font-weight: bold;'>Ticket Summary:</p>
                                <p style='color: #1e293b; margin-bottom: 0;'><strong>Subject:</strong> {title}</p>
                            </div>

                            <p style='color: #334155; line-height: 1.6;'>
                                Thank you for reaching out to **IoTendra Support**. Our technical team has been notified and is currently reviewing your request. 
                            </p>
                            <p style='color: #334155; line-height: 1.6;'>
                                We aim to respond to all inquiries within **24 hours**. In the meantime, feel free to check our documentation or community forums for quick answers.
                            </p>

                            <div style='margin-top: 40px; border-top: 1px solid #f1f5f9; padding-top: 20px;'>
                                <p style='color: #94a3b8; font-size: 14px; margin-bottom: 5px;'>Best regards,</p>
                                <p style='color: #2563eb; font-weight: bold; margin-top: 0;'>The IoTendra Team</p>
                            </div>
                        </div>
                    ",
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
    }
}