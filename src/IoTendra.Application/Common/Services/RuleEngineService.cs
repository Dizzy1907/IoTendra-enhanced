using System.Linq.Dynamic.Core;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using IoTendra.Domain.ValueObjects;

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
        private readonly IWebPushService _webPushService;
        private readonly IMqttPublisher _mqttPublisher;
        private readonly IConfiguration _configuration;
        private readonly IDeviceCommands _devices;

        public RuleEngineService(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            ILogger<RuleEngineService> logger,
            INotificationService notifier,
            IEmailService emailService,
            ISmsService smsService,
            IWebPushService webPushService,
            IMqttPublisher mqttPublisher,
            IConfiguration configuration,
            IDeviceCommands devices)
        {
            _devices = devices;
            _context = context;
            _sensorRepository = sensorRepository;
            _logger = logger;
            _notifier = notifier;
            _emailService = emailService;
            _smsService = smsService;
            _webPushService = webPushService;
            _mqttPublisher = mqttPublisher;
            _configuration = configuration;
        }

        public async Task EvaluateRulesAsync(string deviceName, double currentValue, CancellationToken cancellationToken)
        {
            // 1. Check for anomalies (sudden jumps)
            await CheckAnomaliesAsync(deviceName, currentValue, cancellationToken);

            // Get device info for better messages
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Name == deviceName, cancellationToken);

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
                    // Check cooldown
                    if (rule.LastTriggeredAt.HasValue && rule.CooldownSeconds > 0)
                    {
                        var elapsed = DateTime.UtcNow - rule.LastTriggeredAt.Value;
                        if (elapsed.TotalSeconds < rule.CooldownSeconds)
                        {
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
                        if (RuleActions.Wanted(rule.Action) is bool turnOn && device != null)
                        {
                            var recent = await _sensorRepository.GetByDeviceAsync(device.Id, 2, cancellationToken);
                            var previous = recent.Skip(1).FirstOrDefault()?.Value; // newest first; [0] is this reading
                            if (RuleActions.JustBecameTrue(compiledRule, currentValue, previous))
                            {
                                var target = await _context.Devices
                                    .FirstOrDefaultAsync(d => d.Name == rule.ActionDevice, cancellationToken);
                                if (target == null)
                                    _logger.LogWarning("Rule {Rule}: device {Device} not found", rule.Name, rule.ActionDevice);
                                else
                                    // Not awaited: rules run inside the MQTT listener, which must stay free to receive the reply.
                                    _ = _devices.RunAutomationAsync(target.Id, turnOn, rule.Name);
                            }
                        }

                        // Update last triggered time
                        rule.MarkAsTriggered();
                        
                        // Detect if this is a motion sensor
                        var sensorType = DetectSensorType(device?.SensorType, rule.TriggerDevice);
                        var isMotionSensor = sensorType == "motion";
                        
                        // Handle motion detection - throttle both bell and SMS/Email to 30 seconds
                        bool sendNotifications = true;
                        
                        if (isMotionSensor)
                        {
                            if (currentValue >= 1) // Motion detected
                            {
                                if (rule.AlertStartedAt == null)
                                {
                                    // First detection in this session
                                    rule.StartAlert();
                                    sendNotifications = true;
                                    _logger.LogInformation("Motion alert started for rule: {RuleName}", rule.Name);
                                }
                                else
                                {
                                    // Ongoing motion - check if 30 seconds passed since last notification
                                    rule.IncrementAlertCount();
                                    sendNotifications = rule.ShouldSendSmsEmail(); // Use same 30-second throttle
                                    
                                    if (sendNotifications)
                                    {
                                        rule.UpdateLastSmsEmailSent();
                                        _logger.LogInformation("Motion continuing for rule: {RuleName}, sending periodic notification", rule.Name);
                                    }
                                    else
                                    {
                                        _logger.LogInformation("Motion continuing for rule: {RuleName}, notification throttled", rule.Name);
                                    }
                                }
                            }
                            else // Motion cleared (value == 0)
                            {
                                // Motion ended, send clear notification and reset
                                rule.ClearAlert();
                                sendNotifications = true;
                                _logger.LogInformation("Motion cleared for rule: {RuleName}", rule.Name);
                            }
                        }
                        
                        await _context.SaveChangesAsync(cancellationToken);

                        // Generate user-friendly message (no counter)
                        var message = GenerateAlertMessage(rule.Name, device?.SensorType, rule.TriggerDevice, currentValue, device?.Room);
                        const string notificationType = "alert";

                        _logger.LogWarning("ALARM! Rule Triggered: {RuleName} | Device: {DeviceName} | Type: {SensorType} | Value: {Value} | Condition: {Condition}",
                            rule.Name, deviceName, device?.SensorType, currentValue, rule.Condition);

                        // Send notifications (bell, SMS, Email) - throttled to every 30 seconds for motion
                        if (sendNotifications)
                        {
                            // Parse allowed notification methods from rule parameters
                            var allowedMethods = new List<string> { "web" }; // Web is always default for SignalR/Bell
                            try 
                            {
                                if (!string.IsNullOrEmpty(rule.ActionParameters))
                                {
                                    var paramsDoc = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>(rule.ActionParameters);
                                    if (paramsDoc != null && paramsDoc.TryGetValue("notificationMethods", out var methodsElement) && methodsElement.ValueKind == System.Text.Json.JsonValueKind.Array)
                                    {
                                        foreach (var m in methodsElement.EnumerateArray())
                                        {
                                            allowedMethods.Add(m.GetString()?.ToLower() ?? "");
                                        }
                                    }
                                }
                            }
                            catch (Exception ex)
                            {
                                _logger.LogWarning("Failed to parse notification methods for rule {RuleName}: {Error}", rule.Name, ex.Message);
                                allowedMethods.AddRange(new[] { "email", "sms", "web" }); // Fallback to all if parse fails
                            }

                            // Send SignalR notification to frontend (Bell)
                            if (allowedMethods.Contains("web"))
                            {
                                await _notifier.SendAlarm(rule.Name, message, device);
                            }

                            // Activate buzzer on physical devices via MQTT
                            try
                            {
                                await _mqttPublisher.PublishAlertAsync(currentValue >= 1);
                                _logger.LogInformation("Buzzer alert {Action} via MQTT", currentValue >= 1 ? "activated" : "cleared");
                            }
                            catch (Exception mqttEx)
                            {
                                _logger.LogWarning("Failed to publish buzzer alert: {Error}", mqttEx.Message);
                            }

                            // Send SMS/Email notifications
                            await SendNotificationsAsync(device, rule.Name, message, currentValue, notificationType, true, allowedMethods, cancellationToken);
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError("Rule Error ({RuleName}): {Error}", rule.Name, ex.Message);
                }
            }
        }

        private static string GenerateAlertMessage(string ruleName, string? sensorType, string? deviceName, double value, string? room)
        {
            // Build location string: prefer room, fallback to device name
            var locationPart = !string.IsNullOrEmpty(room) ? room : deviceName ?? "Unknown";

            // Detect sensor type from device name if SensorType is not set
            var effectiveSensorType = DetectSensorType(sensorType, deviceName);

            return effectiveSensorType switch
            {
                "motion" => value >= 1
                    ? $"Movement detected in {locationPart}! Someone or something is moving in this area."
                    : $"No more motion detected in {locationPart}. Area is now clear.",

                "smoke" => value >= 1
                    ? $"Smoke detected in {locationPart}! This could indicate a fire - please check immediately and evacuate if necessary."
                    : $"Smoke alarm in {locationPart} has cleared. The area appears safe now.",

                "waterleak" => value >= 1
                    ? $"Water leak detected in {locationPart}! Please check for flooding or pipe damage immediately."
                    : $"Water leak sensor in {locationPart} is back to normal. No more water detected.",

                "door" => value >= 1
                    ? $"A door or window in {locationPart} was just opened."
                    : $"A door or window in {locationPart} was just closed.",

                "temperature" => $"The temperature in {locationPart} has reached {value:F1}°C, which is outside your set limits.",

                "humidity" => $"The humidity level in {locationPart} is now {value:F1}%, which is outside your comfort range.",

                "co2" => $"Air quality warning in {locationPart}! CO2 level is at {value:F0} ppm. Consider opening windows for fresh air.",

                "light" => $"Light level in {locationPart} changed to {value:F0} lux.",

                "distance" => $"Something was detected by {locationPart} at {value:F1}cm distance.",

                _ => $"Alert from {deviceName ?? ruleName}: A sensor reading of {value:F1} triggered this notification."
            };
        }

        private static string DetectSensorType(string? sensorType, string? deviceName)
        {
            // If SensorType is already set, use it
            if (!string.IsNullOrEmpty(sensorType))
            {
                var type = sensorType.ToLower();
                // Normalize common variations
                if (type.Contains("water") || type.Contains("leak") || type.Contains("flood"))
                    return "waterleak";
                if (type.Contains("temp") || type.Contains("sıcaklık"))
                    return "temperature";
                if (type.Contains("co2") || type.Contains("carbon"))
                    return "co2";
                return type;
            }

            // Try to detect from device name
            if (string.IsNullOrEmpty(deviceName))
                return "unknown";

            var nameLower = deviceName.ToLower();

            if (nameLower.Contains("motion") || nameLower.Contains("pir") || nameLower.Contains("hareket"))
                return "motion";
            if (nameLower.Contains("smoke") || nameLower.Contains("fire") || nameLower.Contains("duman") || nameLower.Contains("yangın"))
                return "smoke";
            if (nameLower.Contains("water") || nameLower.Contains("leak") || nameLower.Contains("flood") || nameLower.Contains("su"))
                return "waterleak";
            if (nameLower.Contains("door") || nameLower.Contains("window") || nameLower.Contains("contact") || nameLower.Contains("kapı") || nameLower.Contains("pencere"))
                return "door";
            if (nameLower.Contains("temp") || nameLower.Contains("sıcaklık"))
                return "temperature";
            if (nameLower.Contains("humid") || nameLower.Contains("nem"))
                return "humidity";
            if (nameLower.Contains("co2") || nameLower.Contains("carbon"))
                return "co2";
            if (nameLower.Contains("light") || nameLower.Contains("lux") || nameLower.Contains("ışık"))
                return "light";
            if (nameLower.Contains("distance") || nameLower.Contains("ultrasonic") || nameLower.Contains("mesafe"))
                return "distance";

            return "unknown";
        }

        private async Task CheckAnomaliesAsync(string deviceName, double currentValue, CancellationToken cancellationToken)
        {
            // Get device to find its ID
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Name == deviceName, cancellationToken);

            if (device == null) return;

            // Skip anomaly detection for binary sensors (motion, smoke, door, etc.)
            var binarySensorTypes = new[] { "motion", "smoke", "door", "waterleak", "water", "leak" };
            if (binarySensorTypes.Contains(device.SensorType?.ToLower()))
            {
                return;
            }

            // Get latest reading from MongoDB
            var lastReading = await _sensorRepository.GetLatestByDeviceAsync(device.Id, cancellationToken);

            if (lastReading == null) return;

            var jump = Math.Abs(currentValue - lastReading.Value);

            // Only alert for significant jumps (scaled based on sensor type)
            var threshold = GetAnomalyThreshold(device.SensorType);
            if (jump > threshold)
            {
                var message = GenerateAnomalyMessage(device.SensorType, deviceName, device.Room, lastReading.Value, currentValue, jump);
                _logger.LogWarning("ANOMALY DETECTED! Device: {DeviceName} | Type: {SensorType} | Jump: {Jump:F2} | Last: {Last} | Current: {Current}",
                    deviceName, device.SensorType, jump, lastReading.Value, currentValue);
                await _notifier.SendAlarm("Unusual Activity", message, device);

                // Anomaly alerts always try SMS and email
                await SendNotificationsAsync(device, "Unusual Activity", message, currentValue, "warning", true, new List<string> { "web", "email", "sms" }, cancellationToken);
            }
        }

        private static double GetAnomalyThreshold(string? sensorType)
        {
            return sensorType?.ToLower() switch
            {
                "temperature" or "temp" => 5.0,     // 5°C jump is unusual
                "humidity" => 15.0,                  // 15% humidity jump
                "co2" or "carbondioxide" => 200.0,  // 200 ppm jump
                "light" or "lux" => 500.0,          // 500 lux jump
                "distance" => 50.0,                  // 50cm jump
                _ => 10.0                            // Default threshold
            };
        }

        private static string GenerateAnomalyMessage(string? sensorType, string deviceName, string? room, double lastValue, double currentValue, double jump)
        {
            var location = !string.IsNullOrEmpty(room) ? $" in {room}" : "";
            var direction = currentValue > lastValue ? "increased" : "decreased";

            return sensorType?.ToLower() switch
            {
                "temperature" or "temp" => $"Unusual temperature change{location}: {direction} by {jump:F1}°C (now {currentValue:F1}°C).",
                "humidity" => $"Unusual humidity change{location}: {direction} by {jump:F1}% (now {currentValue:F1}%).",
                "co2" or "carbondioxide" => $"Unusual CO2 level change{location}: {direction} by {jump:F0} ppm (now {currentValue:F0} ppm).",
                "light" or "lux" => $"Unusual light level change{location}: {direction} by {jump:F0} lux (now {currentValue:F0} lux).",
                "distance" => $"Unusual distance reading{location}: {direction} by {jump:F1}cm (now {currentValue:F1}cm).",
                _ => $"Unusual sensor reading from {deviceName}{location}: value changed by {jump:F2}."
            };
        }

        private async Task SendNotificationsAsync(Device? device, string ruleName, string message, double value, string notificationType, bool sendSmsEmail, List<string> allowedMethods, CancellationToken cancellationToken)
        {
            var users = await _context.Users.Include(u => u.UserRole).ToListAsync(cancellationToken);

            foreach (var user in users.Where(u => AlarmAudience.CanReceive(u, device)))
            {
                var prefs = GetUserNotificationPreferences(user.Preferences);

                // Send Email if enabled, user has email, rule allows it, and global preference allows it
                if (sendSmsEmail && allowedMethods.Contains("email") && !string.IsNullOrEmpty(user.Email) && prefs.ShouldSendEmail(notificationType))
                {
                    try
                    {
                        await _emailService.SendAlarmEmailAsync(user.Email, ruleName, message, value);
                        _logger.LogInformation("📧 Email sent to {Email}", user.Email);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning("Failed to send email to {Email}: {Error}", user.Email, ex.Message);
                    }
                }

                // Send SMS if enabled, user has phone number, rule allows it, and global preference allows it
                if (sendSmsEmail && allowedMethods.Contains("sms") && !string.IsNullOrEmpty(user.PhoneNumber) && prefs.ShouldSendSms(notificationType))
                {
                    try
                    {
                        // Use the friendly message, truncated for SMS
                        var smsMessage = message.Length > 140
                            ? $"IoTendra: {message[..137]}..."
                            : $"IoTendra: {message}";
                        await _smsService.SendAlarmSmsAsync(user.PhoneNumber, smsMessage);
                        _logger.LogInformation("📱 SMS sent to {Phone}", user.PhoneNumber);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning("Failed to send SMS to {Phone}: {Error}", user.PhoneNumber, ex.Message);
                    }
                }

                // Send Web Push if enabled (Web Push maps to 'web' in rule methods)
                if (allowedMethods.Contains("web") && prefs.ShouldSendWebPush(notificationType))
                {
                    try
                    {
                        await _webPushService.SendNotificationAsync(user.Id, ruleName, message, notificationType);
                        _logger.LogInformation("🔔 Web Push sent to user {UserId}", user.Id);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning("Failed to send Web Push to user {UserId}: {Error}", user.Id, ex.Message);
                    }
                }
            }
        }

        private NotificationPreferences GetUserNotificationPreferences(string? preferencesJson)
        {
            if (string.IsNullOrEmpty(preferencesJson))
            {
                return NotificationPreferences.Default;
            }

            try
            {
                var prefs = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>(preferencesJson);
                if (prefs == null)
                {
                    return NotificationPreferences.Default;
                }

                var notificationPrefs = new NotificationPreferences();

                // Email preferences (backward compatible with old 'notifications' key)
                if (prefs.TryGetValue("emailEnabled", out var emailEnabled))
                    notificationPrefs.EmailEnabled = emailEnabled.GetBoolean();
                else if (prefs.TryGetValue("notifications", out var notifications))
                    notificationPrefs.EmailEnabled = notifications.GetBoolean();

                if (prefs.TryGetValue("emailOnAlert", out var emailOnAlert))
                    notificationPrefs.EmailOnAlert = emailOnAlert.GetBoolean();
                if (prefs.TryGetValue("emailOnWarning", out var emailOnWarning))
                    notificationPrefs.EmailOnWarning = emailOnWarning.GetBoolean();
                if (prefs.TryGetValue("emailOnInfo", out var emailOnInfo))
                    notificationPrefs.EmailOnInfo = emailOnInfo.GetBoolean();

                // SMS preferences (backward compatible with old 'smsNotifications' key)
                if (prefs.TryGetValue("smsEnabled", out var smsEnabled))
                    notificationPrefs.SmsEnabled = smsEnabled.GetBoolean();
                else if (prefs.TryGetValue("smsNotifications", out var smsNotifications))
                    notificationPrefs.SmsEnabled = smsNotifications.GetBoolean();

                if (prefs.TryGetValue("smsOnAlert", out var smsOnAlert))
                    notificationPrefs.SmsOnAlert = smsOnAlert.GetBoolean();
                if (prefs.TryGetValue("smsOnWarning", out var smsOnWarning))
                    notificationPrefs.SmsOnWarning = smsOnWarning.GetBoolean();
                if (prefs.TryGetValue("smsOnInfo", out var smsOnInfo))
                    notificationPrefs.SmsOnInfo = smsOnInfo.GetBoolean();

                // Web Push preferences
                if (prefs.TryGetValue("webPushEnabled", out var webPushEnabled))
                    notificationPrefs.WebPushEnabled = webPushEnabled.GetBoolean();
                if (prefs.TryGetValue("webPushOnAlert", out var webPushOnAlert))
                    notificationPrefs.WebPushOnAlert = webPushOnAlert.GetBoolean();
                if (prefs.TryGetValue("webPushOnWarning", out var webPushOnWarning))
                    notificationPrefs.WebPushOnWarning = webPushOnWarning.GetBoolean();
                if (prefs.TryGetValue("webPushOnInfo", out var webPushOnInfo))
                    notificationPrefs.WebPushOnInfo = webPushOnInfo.GetBoolean();

                return notificationPrefs;
            }
            catch
            {
                return NotificationPreferences.Default;
            }
        }
    }
}