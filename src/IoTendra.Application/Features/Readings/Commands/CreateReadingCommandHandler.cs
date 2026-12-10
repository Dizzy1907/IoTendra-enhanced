using IoTendra.Application.Common;
using IoTendra.Application.Features.Readings;
using Microsoft.Extensions.Logging;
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

        private readonly ILogger<CreateReadingCommandHandler> _logger;

        public CreateReadingCommandHandler(
            IApplicationDbContext context,
            ISensorReadingRepository sensorRepository,
            RuleEngineService ruleEngine, 
            INotificationService notifier,
            IDeviceHealthRuleService healthRuleService,
            ILogger<CreateReadingCommandHandler> logger)
        {
            _logger = logger;
            _context = context;
            _sensorRepository = sensorRepository;
            _ruleEngine = ruleEngine;
            _notifier = notifier;
            _healthRuleService = healthRuleService;
        }

        // The board keeps sending its first name, so match that fixed address before the (renamable) name.
        private async Task<Device?> FindAsync(string sentName, CancellationToken cancellationToken)
        {
            // Whatever the capital letters or spaces: names are unique that way (see RegisterDeviceCommand), so this is one device at most.
            var sent = sentName.Trim().ToLowerInvariant();
            var address = $"home/{sent}";
            return await _context.Devices
                    .FirstOrDefaultAsync(d => d.Type == DeviceType.Sensor && d.MqttTopic.ToLower() == address, cancellationToken)
                ?? await _context.Devices.FirstOrDefaultAsync(d => d.Type == DeviceType.Sensor && d.Name.ToLower() == sent, cancellationToken);
        }

        private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, byte> Warned = new();

        // Once per name, and for a limited number of names, so that a flood of made-up names cannot fill the log or this list.
        private void WarnOnce(string name)
        {
            if (Warned.Count < 1000 && Warned.TryAdd(name, 0))
                _logger.LogWarning("Readings from '{Name}' are ignored: no sensor with this name has been added. Add it in Settings first.", name);
        }

        public async Task<Guid> Handle(CreateReadingCommand request, CancellationToken cancellationToken)
        {
            // 1. Cihazı Bul veya Oluştur (SQLite - reference data)
            var name = request.DeviceName.Trim();
            var device = await FindAsync(name, cancellationToken);

            // Smoke from something that is not a smoke sensor goes to a smoke device of its own, and the other readings
            // of a smoke device go to a readings device of their own. Both keep the room.
            Guid? inheritedRoom = null;
            string? reroutedFrom = null;
            if (device != null && (request.SafetyKind != null ? !SafetyReadings.Fits(device, request.SafetyKind) : SafetyReadings.HasSafetyKind(device)))
            {
                inheritedRoom = device.SubAccountId;
                reroutedFrom = device.Name;
                name = request.SafetyKind != null ? SafetyReadings.OwnName(name, request.SafetyKind) : SafetyReadings.ReadingsName(name);
                device = await FindAsync(name, cancellationToken);
            }

            bool isNewDevice = false;
            if (device == null && reroutedFrom == null)
            {
                // Only a sensor an Admin has added takes readings. Otherwise anyone on the broker could fill the home with made-up devices.
                WarnOnce(name);
                UnknownDevices.Record(name, DateTime.UtcNow);
                return Guid.Empty;
            }
            if (device == null)
            {
                // The other half of a device that is ours (see above): at most three per added sensor.
                // Cihaz yoksa yeni oluştur (Topic formatı: home/{isim})
                // Auto-provisioning: Generate a random Serial Number for now
                var serialNumber = Guid.NewGuid().ToString().ToUpper();
                device = new Device(name, serialNumber, $"home/{name}", DeviceType.Sensor);
                if (inheritedRoom is Guid room) device.AssignToSubAccount(room);
                if (reroutedFrom != null)
                {
                    // Its name may say "Smoke", so give it a kind that says it is not.
                    if (request.SafetyKind == null) device.UpdateSensorType("Readings");
                    // Said once, when the new device is made: rules and charts that watch the old name will not see these.
                    _logger.LogWarning("{Old} is {Kind}, so its {What} readings now go to a new device {New}. Rules that watch {Old} will not see them.",
                        reroutedFrom, request.SafetyKind == null ? "a smoke or leak device" : "not a smoke or leak device", request.SafetyKind == null ? "other" : "smoke or leak", name, reroutedFrom);
                }
                                
                _context.Devices.Add(device);
                isNewDevice = true;
            }
            
            // A new sensor, or one named for smoke or leak, learns its kind from such a message, so children are told too.
            if (device.Type == DeviceType.Sensor && request.SafetyKind != null && string.IsNullOrEmpty(device.SensorType)
                && (isNewDevice || AlarmAudience.LooksLikeSafetyName(device.Name)))
                device.UpdateSensorType(request.SafetyKind);

            if (device.Type == DeviceType.Sensor) device.UpdateLastSeen(); // an actuator's state comes only from its board
            
            // Save device changes to SQLite
            await _context.SaveChangesAsync(cancellationToken);

            // 2. Smoke and water leak first: the alarm must not depend on the readings database
            if (request.SafetyKind != null)
                await _ruleEngine.RaiseSafetyAlarmAsync(device, request.Value, request.SafetyKind, cancellationToken);

            // 3. Sensör Verisini MongoDB'ye Kaydet (high-frequency data)
            var reading = new SensorReading(device.Id, request.Value, request.Unit);
            var stored = false;
            try
            {
                await _sensorRepository.InsertAsync(reading, cancellationToken);
                stored = true;
            }
            catch (Exception ex)
            {
                // Rules that only need this value still run.
                _logger.LogError(ex, "Reading of {Device} was not stored", device.Name);
            }

            // 4. Yeni cihaz ise health check rules oluştur
            if (isNewDevice)
            {
                await _healthRuleService.CreateHealthRulesForDeviceAsync(device, _context);
            }

            // 5. Kural Motorunu Çalıştır
            var alreadyAlarmed = request.SafetyKind != null && request.Value > 0;
            await _ruleEngine.EvaluateRulesAsync(device.Name, request.Value, cancellationToken, alreadyAlarmed);

            // Oluşan ID'yi döndür (empty when the reading was not stored)
            return stored ? reading.Id : Guid.Empty;
        }
    }
}
