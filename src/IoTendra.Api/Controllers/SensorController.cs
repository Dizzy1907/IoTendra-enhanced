using Microsoft.AspNetCore.Mvc;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SensorController : ControllerBase
    {
        private readonly ISensorReadingRepository _sensorRepo;
        private readonly IApplicationDbContext _context;

        public SensorController(ISensorReadingRepository sensorRepo, IApplicationDbContext context)
        {
            _sensorRepo = sensorRepo;
            _context = context;
        }

        [HttpPost("generate-test-data")]
        public async Task<IActionResult> GenerateTestData()
        {
            try
            {
                // Get a sample device to use for test data
                var device = await _context.Devices.FirstOrDefaultAsync();
                if (device == null)
                {
                    return BadRequest(new { message = "No devices found in system. Please create a device first." });
                }

                var readings = new List<SensorReading>();
                var random = new Random();
                var now = DateTime.UtcNow;

                // Generate test data for last 24 hours
                for (int i = 0; i < 24; i++)
                {
                    var timestamp = now.AddHours(-i);
                    
                    // Temperature readings
                    readings.Add(new SensorReading(
                        device.Id,
                        Math.Round(20 + random.NextDouble() * 10, 1), // 20-30°C
                        "°C",
                        timestamp
                    ));

                    // Humidity readings (using same device for simplicity)
                    readings.Add(new SensorReading(
                        device.Id,
                        Math.Round(40 + random.NextDouble() * 20, 1), // 40-60%
                        "%",
                        timestamp
                    ));
                }

                await _sensorRepo.InsertManyAsync(readings);

                return Ok(new { 
                    message = "Test sensor data generated successfully",
                    count = readings.Count,
                    deviceId = device.Id,
                    deviceName = device.Name
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Error generating test data", error = ex.Message });
            }
        }

        [HttpGet("latest")]
        public async Task<IActionResult> GetLatestReadings()
        {
            try
            {
                var endTime = DateTime.UtcNow;
                var startTime = endTime.AddMinutes(-5);
                
                var readings = await _sensorRepo.GetByTimeRangeAsync(startTime, endTime, limit: 10);
                
                return Ok(readings);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Error fetching sensor data", error = ex.Message });
            }
        }
    }
}