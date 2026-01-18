using System.Linq.Dynamic.Core;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common.Services
{
    public class RuleEngineService
    {
        private readonly IApplicationDbContext _context;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly ILogger<RuleEngineService> _logger;
        private readonly INotificationService _notifier;
        private readonly IEmailService _emailService;
        private readonly ISmsService _smsService;
        private readonly IConfiguration _configuration;

        public RuleEngineService(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            ILogger<RuleEngineService> logger,
            INotificationService notifier,
            IEmailService emailService,
            ISmsService smsService,
            IConfiguration configuration)
        {
            _context = context;
            _sensorRepository = sensorRepository;
            _logger = logger;
            _notifier = notifier;
            _emailService = emailService;
            _smsService = smsService;
            _configuration = configuration;
        }

        public async Task EvaluateRulesAsync(string deviceName, double currentValue, CancellationToken cancellationToken)
        {
            // 1. Check for anomalies (sudden jumps)
            await CheckAnomaliesAsync(deviceName, currentValue, cancellationToken);

            // 2. Bu cihazı hedefleyen aktif kuralları veritabanından çek
            var rules = await _context.AutomationRules
                .Where(r => r.TriggerDevice == deviceName 
                            && r.IsActive 
                            && !r.Condition.Contains("NoData"))
                .ToListAsync(cancellationToken);

            if (!rules.Any()) return;

            // 2. Her kuralı tek tek kontrol et
            foreach (var rule in rules)
            {
                try
                {
                    // Check cooldown - but allow re-notification every 30 seconds if not dismissed
                    if (rule.LastTriggeredAt.HasValue)
                    {
                        var elapsed = DateTime.UtcNow - rule.LastTriggeredAt.Value;
                        
                        // Check if there are unread notifications for this rule
                        var hasUnreadNotif = await _context.Notifications
                            .AnyAsync(n => n.Title == rule.Name && !n.IsRead, cancellationToken);
                        
                        if (hasUnreadNotif)
                        {
                            // Has unread notification - resend every 30 seconds
                            if (elapsed.TotalSeconds < 30)
                            {
                                continue;
                            }
                        }
                        else if (rule.CooldownSeconds > 0 && elapsed.TotalSeconds < rule.CooldownSeconds)
                        {
                            // No unread notification - respect full cooldown
                            continue;
                        }
                    }

                    // --- SİHİRLİ KISIM ---
                    // String olan kuralı (Value > 25), çalıştırılabilir koda çeviriyoruz.
                    var p = Expression.Parameter(typeof(double), "Value");
                    var e = DynamicExpressionParser.ParseLambda(new[] { p }, null, rule.Condition);
                    var compiledRule = (Func<double, bool>)e.Compile();

                    // Kuralı çalıştır!
                    var isTriggered = compiledRule(currentValue);

                    if (isTriggered)
                    {
                        // Update last triggered time
                        rule.MarkAsTriggered();
                        await _context.SaveChangesAsync(cancellationToken);

                        var message = $"⚠️ {rule.Name}: Value {currentValue} exceeded threshold";

                        _logger.LogWarning($"🔥 ALARM! Rule Triggered: {rule.Name} | Value: {currentValue} | Condition: {rule.Condition}");

                        // Save notification to database
                        var notification = new Notification
                        {
                            UserId = "system",
                            Title = rule.Name,
                            Message = message,
                            Type = "alert",
                            CreatedAt = DateTime.UtcNow,
                            IsRead = false
                        };
                        _context.Notifications.Add(notification);
                        await _context.SaveChangesAsync(cancellationToken);

                        // 1. Send SignalR notification to frontend
                        await _notifier.SendAlarm(rule.Name, message);

                        // 2. Send email to all users with email notifications enabled
                        var usersWithEmail = await _context.Users
                            .Where(u => !string.IsNullOrEmpty(u.Email))
                            .ToListAsync(cancellationToken);

                        foreach (var user in usersWithEmail)
                        {
                            try
                            {
                                bool sendEmail = true;
                                if (!string.IsNullOrEmpty(user.Preferences))
                                {
                                    var prefs = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>(user.Preferences);
                                    if (prefs != null && prefs.ContainsKey("notifications"))
                                    {
                                        sendEmail = prefs["notifications"].GetBoolean();
                                    }
                                }

                                if (sendEmail)
                                {
                                    await _emailService.SendAlarmEmailAsync(user.Email, rule.Name, message, currentValue);
                                    _logger.LogInformation($"📧 Email sent to {user.Email}");
                                }
                            }
                            catch (Exception ex)
                            {
                                _logger.LogWarning($"Failed to send email to {user.Email}: {ex.Message}");
                            }
                        }

                        // 3. Send SMS to all users with SMS notifications enabled
                        var usersWithPhone = await _context.Users
                            .Where(u => !string.IsNullOrEmpty(u.PhoneNumber))
                            .ToListAsync(cancellationToken);

                        foreach (var user in usersWithPhone)
                        {
                            try
                            {
                                bool sendSms = false;
                                if (!string.IsNullOrEmpty(user.Preferences))
                                {
                                    var prefs = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>(user.Preferences);
                                    if (prefs != null && prefs.ContainsKey("smsNotifications"))
                                    {
                                        sendSms = prefs["smsNotifications"].GetBoolean();
                                    }
                                }

                                if (sendSms)
                                {
                                    var smsMessage = $"🚨 IoTendra: {rule.Name} - Value: {currentValue:F1}";
                                    await _smsService.SendAlarmSmsAsync(user.PhoneNumber, smsMessage);
                                    _logger.LogInformation($"📱 SMS sent to {user.PhoneNumber}");
                                }
                            }
                            catch (Exception ex)
                            {
                                _logger.LogWarning($"Failed to send SMS to {user.PhoneNumber}: {ex.Message}");
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError($"Kural Hatası ({rule.Name}): {ex.Message}");
                }
            }
        }

        private async Task CheckAnomaliesAsync(string deviceName, double currentValue, CancellationToken cancellationToken)
        {
            // Get device to find its ID
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Name == deviceName, cancellationToken);
            
            if (device == null) return;

            // Get latest reading from MongoDB
            var lastReading = await _sensorRepository.GetLatestByDeviceAsync(device.Id, cancellationToken);

            if (lastReading == null) return;

            var jump = Math.Abs(currentValue - lastReading.Value);
            
            if (jump > 0.2)
            {
                _logger.LogWarning($"⚠️ ANOMALY DETECTED! Device: {deviceName} | Jump: {jump:F2} | Last: {lastReading.Value} | Current: {currentValue}");
                await _notifier.SendAlarm("Anomaly Detected", $"{deviceName}: Sudden change of {jump:F2} detected!");
            }
        }
    }
}