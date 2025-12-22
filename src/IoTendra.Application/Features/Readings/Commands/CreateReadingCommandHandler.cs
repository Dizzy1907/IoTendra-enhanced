using MediatR;
using IoTendra.Domain.Entities;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Services;

namespace IoTendra.Application.Features.Readings.Commands
{
    public class CreateReadingCommandHandler : IRequestHandler<CreateReadingCommand, Guid>
    {
        private readonly IApplicationDbContext _context;
        private readonly RuleEngineService _ruleEngine;
        private readonly INotificationService _notifier;
        private readonly IDeviceHealthRuleService _healthRuleService;

        public CreateReadingCommandHandler(
            IApplicationDbContext context, 
            RuleEngineService ruleEngine, 
            INotificationService notifier,
            IDeviceHealthRuleService healthRuleService)
        {
            _context = context;
            _ruleEngine = ruleEngine;
            _notifier = notifier;
            _healthRuleService = healthRuleService;
        }

        public async Task<Guid> Handle(CreateReadingCommand request, CancellationToken cancellationToken)
        {
            // 1. Cihazı Bul veya Oluştur
            var device = await _context.Devices
                .FirstOrDefaultAsync(d => d.Name == request.DeviceName, cancellationToken);

            bool isNewDevice = false;
            if (device == null)
            {
                // Cihaz yoksa yeni oluştur (Topic formatı: home/{isim})
                device = new Device(request.DeviceName, $"home/{request.DeviceName}", DeviceType.Sensor);
                _context.Devices.Add(device);
                isNewDevice = true;
            }
            
            device.UpdateLastSeen();

            // 2. Veriyi Kaydet
            var reading = new SensorReading(device.Id, request.Value, request.Unit);
            _context.SensorReadings.Add(reading);
            
            // Veritabanına işle
            await _context.SaveChangesAsync(cancellationToken);

            // 3. Yeni cihaz ise health check rules oluştur
            if (isNewDevice)
            {
                await _healthRuleService.CreateHealthRulesForDeviceAsync(device, _context);
            }

            // 4. SignalR ile Frontend'e Bildir (Canlı Veri)
            await _notifier.SendSensorUpdate(request.DeviceName, request.Value, request.Unit);

            // 5. Kural Motorunu Çalıştır
            await _ruleEngine.EvaluateRulesAsync(request.DeviceName, request.Value, cancellationToken);

            // Oluşan ID'yi döndür
            return reading.Id;
        }
    }
}
