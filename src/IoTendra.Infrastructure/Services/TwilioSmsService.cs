using Twilio;
using Twilio.Rest.Api.V2010.Account;
using Twilio.Types;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Infrastructure.Services
{
    public class TwilioSmsService : ISmsService
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<TwilioSmsService> _logger;
        private readonly bool _isConfigured;

        public TwilioSmsService(IConfiguration configuration, ILogger<TwilioSmsService> logger)
        {
            _configuration = configuration;
            _logger = logger;

            var accountSid = _configuration["Twilio:AccountSid"];
            var authToken = _configuration["Twilio:AuthToken"];

            if (!string.IsNullOrEmpty(accountSid) && !string.IsNullOrEmpty(authToken))
            {
                TwilioClient.Init(accountSid, authToken);
                _isConfigured = true;
                _logger.LogInformation("Twilio SMS service initialized successfully");
            }
            else
            {
                _isConfigured = false;
                _logger.LogWarning("Twilio credentials not configured. SMS functionality disabled.");
            }
        }

        public async Task SendAlarmSmsAsync(string phoneNumber, string message)
        {
            if (!_isConfigured)
            {
                _logger.LogWarning("SMS not sent - Twilio not configured");
                return;
            }

            if (string.IsNullOrEmpty(phoneNumber))
            {
                _logger.LogWarning("SMS not sent - no phone number provided");
                return;
            }

            try
            {
                var fromNumber = _configuration["Twilio:FromNumber"];
                
                if (string.IsNullOrEmpty(fromNumber))
                {
                    _logger.LogWarning("SMS not sent - Twilio FromNumber not configured");
                    return;
                }

                var smsMessage = await MessageResource.CreateAsync(
                    body: message,
                    from: new PhoneNumber(fromNumber),
                    to: new PhoneNumber(phoneNumber)
                );

                _logger.LogInformation($"SMS sent successfully. SID: {smsMessage.Sid}");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send SMS notification");
                // Don't throw - SMS failure shouldn't break the alarm flow
            }
        }
    }
}
