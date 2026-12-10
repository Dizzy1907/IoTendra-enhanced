using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using MediatR;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Application.Common;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ReadingsController : ControllerBase
    {
        private readonly IMediator _mediator;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly IApplicationDbContext _context;

        private readonly IPermissionService _permissions;
        private readonly IoTendra.Application.Interfaces.ICurrentUserService _currentUser;

        public ReadingsController(
            IMediator mediator,
            ISensorReadingRepository sensorRepository,
            IApplicationDbContext context,
            IPermissionService permissions,
            IoTendra.Application.Interfaces.ICurrentUserService currentUser)
        {
            _permissions = permissions;
            _currentUser = currentUser;
            _mediator = mediator;
            _sensorRepository = sensorRepository;
            _context = context;
        }

        /// <summary>
        /// Yeni sensör verisi ekle
        /// </summary>
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<Guid>> Create(CreateReadingCommand command)
        {
            var id = await _mediator.Send(command);
            return Ok(new { id, message = "Sensör verisi başarıyla kaydedildi" });
        }

        /// <summary>
        /// Cihaza göre sensör verilerini getir
        /// </summary>
        [HttpGet("device/{deviceName}")]
        public async Task<ActionResult> GetByDevice(string deviceName, [FromQuery] double hours = 24)
        {
            // Find device by name to get its ID
            var device = await _context.Devices
                .Where(d => d.Name == deviceName)
                .FirstOrDefaultAsync();
            
            // Someone else's sensor looks the same as a missing one.
            if (device == null || !await _permissions.CanAccessDeviceAsync(_currentUser.UserId, device.Id))
                return NotFound($"Device '{deviceName}' not found");

            hours = Math.Clamp(hours, 1, 168);
            var since = DateTime.UtcNow.AddHours(-hours);
            // shortcut: averaged here, enough for one reading per 2 s over 24 h; group in MongoDB if that gets slow.
            var readings = await _sensorRepository.GetByDeviceAndTimeRangeAsync(
                device.Id, since, DateTime.UtcNow, 100_000);

            // About 300 points whatever the time range.
            return Ok(ReadingBuckets.Group(
                readings.Select(r => (r.Timestamp, r.Value, r.Unit)), TimeSpan.FromHours(hours / 288)));
        }

        /// <summary>
        /// Son sensör verilerini getir (her cihazdan son veri)
        /// </summary>
        /// <summary>
        /// Latest value of every smoke and water leak sensor, for every signed-in user: these are shown to
        /// children even for rooms that are not theirs. Nothing else about those rooms is included.
        /// </summary>
        [HttpGet("safety")]
        public async Task<ActionResult> GetSafety()
        {
            var sensors = (await _context.Devices.ToListAsync()).Where(AlarmAudience.IsSafety).ToList();
            var rooms = await _context.SubAccounts.ToDictionaryAsync(r => r.Id, r => r.Name);
            var result = new List<object>();
            // All at once: with one query after the other a slow database makes the red bar wait for each in turn.
            var latest = await Task.WhenAll(sensors.Select(d => _sensorRepository.GetLatestByDeviceAsync(d.Id)));
            foreach (var (device, reading) in sensors.Zip(latest))
            {
                if (reading == null) continue;
                result.Add(new {
                    DeviceId = device.Id,
                    DeviceName = device.Name,
                    Kind = AlarmAudience.IsSmoke(device) ? "smoke" : "leak",
                    Room = device.SubAccountId is Guid id ? rooms.GetValueOrDefault(id) : null,
                    reading.Value,
                    reading.Timestamp
                });
            }

            return Ok(result);
        }

        [HttpGet("latest")]
        public async Task<ActionResult> GetLatest()
        {
            var mine = await _permissions.GetAccessibleDeviceIdsAsync(_currentUser.UserId);
            var devices = await _context.Devices.Where(d => mine.Contains(d.Id)).ToListAsync();
            var latestReadings = new List<object>();
            var latest = await Task.WhenAll(devices.Select(d => _sensorRepository.GetLatestByDeviceAsync(d.Id)));

            foreach (var (device, reading) in devices.Zip(latest))
            {
                if (reading != null)
                {
                    latestReadings.Add(new {
                        reading.Id,
                        reading.Value,
                        reading.Unit,
                        reading.Timestamp,
                        DeviceName = device.Name
                    });
                }
            }

            return Ok(latestReadings);
        }
    }
}