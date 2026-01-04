using System.Net;
using System.Net.Mail;
using IoTendra.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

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
                    _logger.LogWarning("Email configuration missing, falling back to console");
                    LogToConsole(email, userName, activationCode);
                    return;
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
                
                Console.WriteLine($"\n[EMAIL] ==========================================");
                Console.WriteLine($"[EMAIL] Attempting to send activation code");
                Console.WriteLine($"[EMAIL] To: {email}");
                Console.WriteLine($"[EMAIL] From: {fromEmail}");
                Console.WriteLine($"[EMAIL] SMTP: {smtpHost}:{smtpPort}");
                Console.WriteLine($"[EMAIL] SSL Enabled: {enableSsl}");
                Console.WriteLine($"[EMAIL] ==========================================\n");

                await client.SendMailAsync(mailMessage);
                
                Console.WriteLine($"[EMAIL] ✅ SUCCESS - Email sent to {email}");
                _logger.LogInformation($"Activation email sent successfully to {email}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"\n[EMAIL ERROR] ==========================================");
                Console.WriteLine($"[EMAIL ERROR] ❌ Failed to send email");
                Console.WriteLine($"[EMAIL ERROR] To: {email}");
                Console.WriteLine($"[EMAIL ERROR] Error: {ex.Message}");
                Console.WriteLine($"[EMAIL ERROR] Stack: {ex.StackTrace}");
                Console.WriteLine($"[EMAIL ERROR] ==========================================\n");
                
                _logger.LogError(ex, $"Failed to send activation email to {email}");
                LogToConsole(email, userName, activationCode);
            }
        }

        private void LogToConsole(string email, string userName, string activationCode)
        {
            Console.WriteLine($"\n[ACTIVATION CODE] ========================");
            Console.WriteLine($"To: {email}");
            Console.WriteLine($"User: {userName}");
            Console.WriteLine($"Code: {activationCode}");
            Console.WriteLine($"==========================================\n");
        }
    }
}