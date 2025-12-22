using Microsoft.AspNetCore.Mvc;
using MediatR;
using IoTendra.Application.Features.Readings.Commands;
using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ReadingsController : ControllerBase
    {
        private readonly IMediator _mediator;
        private readonly ApplicationDbContext _context;

        public ReadingsController(IMediator mediator, ApplicationDbContext context)
        {
            _mediator = mediator;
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
        public async Task<ActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int size = 50)
        {
            var readings = await _context.SensorReadings
                .Include(r => r.Device)
                .OrderByDescending(r => r.Timestamp)
                .Skip((page - 1) * size)
                .Take(size)
                .Select(r => new {
                    r.Id,
                    r.Value,
                    r.Unit,
                    r.Timestamp,
                    DeviceName = r.Device.Name
                })
                .ToListAsync();

            return Ok(readings);
        }

        /// <summary>
        /// Cihaza göre sensör verilerini getir
        /// </summary>
        [HttpGet("device/{deviceName}")]
        public async Task<ActionResult> GetByDevice(string deviceName, [FromQuery] int hours = 24)
        {
            var since = DateTime.UtcNow.AddHours(-hours);
            
            var readings = await _context.SensorReadings
                .Include(r => r.Device)
                .Where(r => r.Device.Name == deviceName && r.Timestamp >= since)
                .OrderByDescending(r => r.Timestamp)
                .Select(r => new {
                    r.Id,
                    r.Value,
                    r.Unit,
                    r.Timestamp
                })
                .ToListAsync();

            return Ok(readings);
        }

        /// <summary>
        /// Son sensör verilerini getir (her cihazdan son veri)
        /// </summary>
        [HttpGet("latest")]
        public async Task<ActionResult> GetLatest()
        {
            var latestReadings = await _context.SensorReadings
                .Include(r => r.Device)
                .GroupBy(r => r.Device.Name)
                .Select(g => g.OrderByDescending(r => r.Timestamp).First())
                .Select(r => new {
                    r.Id,
                    r.Value,
                    r.Unit,
                    r.Timestamp,
                    DeviceName = r.Device.Name
                })
                .ToListAsync();

            return Ok(latestReadings);
        }
    }
}