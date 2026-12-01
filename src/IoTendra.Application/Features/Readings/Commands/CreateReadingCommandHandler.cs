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
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly RuleEngineService _ruleEngine;
        private readonly INotificationService _notifier;
        private readonly IDeviceHealthRuleService _healthRuleService;

        public CreateReadingCommandHandler(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            RuleEngineService ruleEngine, 
            INotificationService notifier,
            IDeviceHealthRuleService healthRuleService)
        {
            _context = context;
            _sensorRepository = sensorRepository;
            _ruleEngine = ruleEngine;
            _notifier = notifier;
            _healthRuleService = healthRuleService;
        }

        public async Task<Guid> Handle(CreateReadingCommand request, CancellationToken cancellationToken)
        {
            // 1. Cihazı Bul veya Oluştur (SQLite - reference data)
            // The board keeps sending its first name, so match that fixed address before the (renamable) name.
            var address = $"home/{request.DeviceName}";
            var device = await _context.Devices
                    .FirstOrDefaultAsync(d => d.Type == DeviceType.Sensor && d.MqttTopic == address, cancellationToken)
                ?? await _context.Devices
                    .FirstOrDefaultAsync(d => d.Name == request.DeviceName, cancellationToken);

            bool isNewDevice = false;
            if (device == null)
            {
                // Cihaz yoksa yeni oluştur (Topic formatı: home/{isim})
                // Auto-provisioning: Generate a random Serial Number for now
                var serialNumber = Guid.NewGuid().ToString().ToUpper();
                device = new Device(request.DeviceName, serialNumber, $"home/{request.DeviceName}", DeviceType.Sensor);
                
                _context.Devices.Add(device);
                isNewDevice = true;
            }
            
            if (device.Type == DeviceType.Sensor) device.UpdateLastSeen(); // an actuator's state comes only from its board
            
            // Save device changes to SQLite
            await _context.SaveChangesAsync(cancellationToken);

            // 2. Sensör Verisini MongoDB'ye Kaydet (high-frequency data)
            var reading = new SensorReading(device.Id, request.Value, request.Unit);
            await _sensorRepository.InsertAsync(reading, cancellationToken);

            // 3. Yeni cihaz ise health check rules oluştur
            if (isNewDevice)
            {
                await _healthRuleService.CreateHealthRulesForDeviceAsync(device, _context);
            }

            // 4. SignalR ile Frontend'e Bildir (Canlı Veri)
            await _notifier.SendSensorUpdate(device.Name, request.Value, request.Unit);

            // 5. Kural Motorunu Çalıştır
            await _ruleEngine.EvaluateRulesAsync(device.Name, request.Value, cancellationToken);

            // Oluşan ID'yi döndür
            return reading.Id;
        }
    }
}
