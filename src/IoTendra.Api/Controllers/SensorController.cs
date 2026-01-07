using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace IoTendra.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize] // SECURITY: Authentication required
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
        public async Task<IActionResult> GenerateTestData([FromQuery] int hours = 1)
        {
            try
            {
                var devices = await _context.Devices.ToListAsync();
                if (devices == null || !devices.Any())
                {
                    return BadRequest(new { message = "No devices found in system. Please create some devices first." });
                }

                var random = new Random();
                var now = DateTime.UtcNow;
                var startTime = now.AddHours(-hours);
                
                // Interval: 2 seconds
                int intervalSeconds = 2;
                long totalSteps = (long)hours * 3600 / intervalSeconds;
                int batchSize = 5000;
                int totalCreated = 0;

                foreach (var device in devices)
                {
                    var readingsBatch = new List<SensorReading>();
                    for (long i = 0; i < totalSteps; i++)
                    {
                        var timestamp = startTime.AddSeconds(i * intervalSeconds);
                        double value = 0;
                        string unit = "";

                        // Generate realistic values based on Device Type or Name
                        if (device.Type == DeviceType.Sensor || device.Name.Contains("Temperature", StringComparison.OrdinalIgnoreCase))
                        {
                            value = Math.Round(20 + random.NextDouble() * 10, 1); // 20-30°C
                            unit = "°C";
                        }
                        else if (device.Name.Contains("Humidity", StringComparison.OrdinalIgnoreCase))
                        {
                            value = Math.Round(40 + random.NextDouble() * 20, 1); // 40-60%
                            unit = "%";
                        }
                        else if (device.Name.Contains("Light", StringComparison.OrdinalIgnoreCase))
                        {
                            value = random.Next(0, 100);
                            unit = "%";
                        }
                        else if (device.Name.Contains("CO2", StringComparison.OrdinalIgnoreCase))
                        {
                            value = random.Next(400, 1000);
                            unit = "ppm";
                        }
                        else
                        {
                            value = random.NextDouble() * 100;
                            unit = "";
                        }

                        readingsBatch.Add(new SensorReading(device.Id, value, unit, timestamp));

                        if (readingsBatch.Count >= batchSize)
                        {
                            await _sensorRepo.InsertManyAsync(readingsBatch);
                            totalCreated += readingsBatch.Count;
                            readingsBatch.Clear();
                        }
                    }

                    if (readingsBatch.Any())
                    {
                        await _sensorRepo.InsertManyAsync(readingsBatch);
                        totalCreated += readingsBatch.Count;
                    }
                }

                return Ok(new { 
                    message = "Test sensor data generated successfully",
                    hoursGenerated = hours,
                    totalReadingsProduced = totalCreated,
                    devicesCount = devices.Count,
                    intervalSeconds = intervalSeconds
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