using System.Linq.Dynamic.Core;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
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

        public RuleEngineService(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            ILogger<RuleEngineService> logger,
            INotificationService notifier)
        {
            _context = context;
            _sensorRepository = sensorRepository;
            _logger = logger;
            _notifier = notifier;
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
                    // --- SİHİRLİ KISIM ---
                    // String olan kuralı (Value > 25), çalıştırılabilir koda çeviriyoruz.
                    var p = Expression.Parameter(typeof(double), "Value");
                    var e = DynamicExpressionParser.ParseLambda(new[] { p }, null, rule.Condition);
                    var compiledRule = (Func<double, bool>)e.Compile();

                    // Kuralı çalıştır!
                    var isTriggered = compiledRule(currentValue);

                    if (isTriggered)
                    {
                        // Şart sağlandı! (Burada ileride MQTT ile lamba açma komutu göndereceğiz)
                        _logger.LogWarning($"🔥 ALARM! Kural Tetiklendi: {rule.Name} | Değer: {currentValue} | Şart: {rule.Condition}");
                        
                        // Frontend'e bildirim gönder
                        await _notifier.SendAlarm(rule.Name, $"Değer sınırın üzerinde: {currentValue}");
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