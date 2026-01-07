using Microsoft.AspNetCore.Mvc;
using MediatR;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ReadingsController : ControllerBase
    {
        private readonly IMediator _mediator;
        private readonly ISensorReadingRepository _sensorRepository;
        private readonly IApplicationDbContext _context;

        public ReadingsController(
            IMediator mediator, 
            ISensorReadingRepository sensorRepository,
            IApplicationDbContext context)
        {
            _mediator = mediator;
            _sensorRepository = sensorRepository;
            _context = context;
        }

        /// <summary>
        /// Yeni sensör verisi ekle
        /// </summary>
        [HttpPost]
        public async Task<ActionResult<Guid>> Create(CreateReadingCommand command)
        {
            var id = await _mediator.Send(command);
            return Ok(new { id, message = "Sensör verisi başarıyla kaydedildi" });
        }

        /// <summary>
        /// Tüm sensör verilerini getir
        /// </summary>
        [HttpGet]
        public async Task<ActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int size = 500, [FromQuery] int hours = 24)
        {
            var to = DateTime.UtcNow;
            var from = DateTime.UtcNow.AddHours(-hours); // Default last 24 hours
            
            var readings = await _sensorRepository.GetByTimeRangeAsync(from, to, Math.Max(size, 2000)); // Ensure enough data for 24h
            
            var result = readings.Select(r => new {
                r.Id,
                r.Value,
                r.Unit,
                r.Timestamp,
                DeviceId = r.DeviceId
            }).Skip((page - 1) * size).Take(size);

            return Ok(result);
        }

        /// <summary>
        /// Cihaza göre sensör verilerini getir
        /// </summary>
        [HttpGet("device/{deviceName}")]
        public async Task<ActionResult> GetByDevice(string deviceName, [FromQuery] int hours = 24)
        {
            // Find device by name to get its ID
            var device = await _context.Devices
                .Where(d => d.Name == deviceName)
                .FirstOrDefaultAsync();
            
            if (device == null)
                return NotFound($"Device '{deviceName}' not found");

            var since = DateTime.UtcNow.AddHours(-hours);
            var readings = await _sensorRepository.GetByDeviceAndTimeRangeAsync(
                device.Id, since, DateTime.UtcNow, 2000); // Increased limit for 24h data
            
            var result = readings.Select(r => new {
                r.Id,
                r.Value,
                r.Unit,
                r.Timestamp
            });

            return Ok(result);
        }

        /// <summary>
        /// Son sensör verilerini getir (her cihazdan son veri)
        /// </summary>
        [HttpGet("latest")]
        public async Task<ActionResult> GetLatest()
        {
            var devices = await _context.Devices.ToListAsync();
            var latestReadings = new List<object>();
            
            foreach (var device in devices)
            {
                var reading = await _sensorRepository.GetLatestByDeviceAsync(device.Id);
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