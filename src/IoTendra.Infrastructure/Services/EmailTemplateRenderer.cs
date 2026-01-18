using System.Net;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>
    /// Renders email templates with proper HTML encoding to prevent XSS attacks.
    /// All user input is sanitized before being inserted into HTML templates.
    /// </summary>
    public interface IEmailTemplateRenderer
    {
        string RenderActivationEmail(string userName, string activationCode);
        string RenderSupportTicket(string userEmail, string title, string message);
        string RenderSupportConfirmation(string title);
        string RenderAlarmEmail(string ruleName, string message, double value);
    }

    public class EmailTemplateRenderer : IEmailTemplateRenderer
    {
        public string RenderActivationEmail(string userName, string activationCode)
        {
            // HTML encode all user input to prevent XSS
            var safeUserName = WebUtility.HtmlEncode(userName);
            var safeCode = WebUtility.HtmlEncode(activationCode);

            return $@"
                <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;'>
                    <h2 style='color: #3b82f6;'>Merhaba {safeUserName},</h2>
                    <p>IoTendra hesabınız için aktivasyon kodunuz:</p>
                    <div style='text-align: center; margin: 30px 0;'>
                        <span style='font-size: 32px; font-weight: bold; color: #3b82f6; background: #f1f5f9; padding: 20px 40px; border-radius: 8px; display: inline-block;'>{safeCode}</span>
                    </div>
                    <p style='color: #ef4444;'><strong>Bu kod 15 dakika içinde geçerliliğini yitirecektir.</strong></p>
                    <p>İyi günler,<br><strong>IoTendra Ekibi</strong></p>
                </div>
            ";
        }

        public string RenderSupportTicket(string userEmail, string title, string message)
        {
            var safeEmail = WebUtility.HtmlEncode(userEmail);
            var safeTitle = WebUtility.HtmlEncode(title);
            var safeMessage = WebUtility.HtmlEncode(message);

            return $@"
                <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px;'>
                    <h2 style='color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 10px;'>New Support Request</h2>
                    <p><strong>User Email:</strong> {safeEmail}</p>
                    <p><strong>Subject:</strong> {safeTitle}</p>
                    <div style='background: #f8fafc; padding: 15px; border-radius: 8px; margin-top: 20px; border-left: 4px solid #2563eb;'>
                        <p style='white-space: pre-wrap;'>{safeMessage}</p>
                    </div>
                    <hr style='margin-top: 30px; border: 0; border-top: 1px solid #e2e8f0;'>
                    <p style='font-size: 11px; color: #94a3b8;'>Internal notification from IoTendra Dashboard.</p>
                </div>
            ";
        }

        public string RenderSupportConfirmation(string title)
        {
            var safeTitle = WebUtility.HtmlEncode(title);

            return $@"
                <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 30px; border-radius: 16px; background-color: #ffffff;'>
                    <div style='text-align: center; margin-bottom: 30px;'>
                        <h2 style='color: #2563eb; margin-top: 0;'>Ticket Received!</h2>
                        <p style='color: #64748b; font-size: 16px;'>Hello, we've got your message and we're on it.</p>
                    </div>
                    
                    <div style='background: #f1f5f9; padding: 20px; border-radius: 12px; margin-bottom: 30px;'>
                        <p style='margin-top: 0; color: #475569; font-weight: bold;'>Ticket Summary:</p>
                        <p style='color: #1e293b; margin-bottom: 0;'><strong>Subject:</strong> {safeTitle}</p>
                    </div>

                    <p style='color: #334155; line-height: 1.6;'>
                        Thank you for reaching out to IoTendra Support. Our technical team has been notified and is currently reviewing your request. 
                    </p>
                    <p style='color: #334155; line-height: 1.6;'>
                        We aim to respond to all inquiries within 24 hours. In the meantime, feel free to check our documentation or community forums for quick answers.
                    </p>

                    <div style='margin-top: 40px; border-top: 1px solid #f1f5f9; padding-top: 20px;'>
                        <p style='color: #94a3b8; font-size: 14px; margin-bottom: 5px;'>Best regards,</p>
                        <p style='color: #2563eb; font-weight: bold; margin-top: 0;'>The IoTendra Team</p>
                    </div>
                </div>
            ";
        }

        public string RenderAlarmEmail(string ruleName, string message, double value)
        {
            var safeRuleName = WebUtility.HtmlEncode(ruleName);
            var safeMessage = WebUtility.HtmlEncode(message);
            var turkeyTime = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Turkey Standard Time"));
            var timestamp = turkeyTime.ToString("dd.MM.yyyy HH:mm:ss") + " (Turkey)";

            return $@"
                <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #fecaca; padding: 30px; border-radius: 16px; background: linear-gradient(135deg, #fef2f2 0%, #fff 100%);'>
                    <div style='text-align: center; margin-bottom: 20px;'>
                        <span style='font-size: 48px;'>🚨</span>
                        <h2 style='color: #dc2626; margin: 10px 0;'>ALARM TETİKLENDİ</h2>
                    </div>
                    
                    <div style='background: #fee2e2; padding: 20px; border-radius: 12px; border-left: 4px solid #dc2626; margin-bottom: 20px;'>
                        <p style='margin: 0; color: #991b1b; font-size: 14px;'><strong>Kural:</strong> {safeRuleName}</p>
                        <p style='margin: 10px 0 0 0; color: #b91c1c; font-size: 18px; font-weight: bold;'>{safeMessage}</p>
                        <p style='margin: 10px 0 0 0; color: #991b1b; font-size: 14px;'><strong>Değer:</strong> {value:F2}</p>
                    </div>

                    <div style='background: #f8fafc; padding: 15px; border-radius: 8px;'>
                        <p style='margin: 0; color: #64748b; font-size: 12px;'>⏰ Zaman: {timestamp}</p>
                    </div>

                    <div style='margin-top: 30px; border-top: 1px solid #fecaca; padding-top: 20px;'>
                        <p style='color: #94a3b8; font-size: 12px; margin: 0;'>Bu otomatik bir bildirimdir. IoTendra Smart Home Sistemi tarafından gönderilmiştir.</p>
                    </div>
                </div>
            ";
        }
    }
}
