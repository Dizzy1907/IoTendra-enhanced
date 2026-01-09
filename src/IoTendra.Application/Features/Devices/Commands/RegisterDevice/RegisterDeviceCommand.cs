using MediatR;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.RegisterDevice
{
    public class RegisterDeviceCommand : IRequest<DeviceDto>
    {
        public string Name { get; set; } = string.Empty;
        public string SerialNumber { get; set; } = string.Empty;
        public DeviceType Type { get; set; }
        public string? MqttTopic { get; set; }
        public string? SensorType { get; set; }

        public RegisterDeviceCommand(string name, string serialNumber, DeviceType type, string? mqttTopic, string? sensorType)
        {
            Name = name;
            SerialNumber = serialNumber;
            Type = type;
            MqttTopic = mqttTopic;
            SensorType = sensorType;
        }
    }

    public class RegisterDeviceCommandHandler : IRequestHandler<RegisterDeviceCommand, DeviceDto>
    {
        private readonly IApplicationDbContext _context;

        public RegisterDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<DeviceDto> Handle(RegisterDeviceCommand request, CancellationToken cancellationToken)
        {
            var topic = request.MqttTopic ?? $"iotendra/devices/{request.SerialNumber}";
            var device = new Device(request.Name, request.SerialNumber, topic, request.Type, sensorType: request.SensorType);
            
            _context.Devices.Add(device);
            await _context.SaveChangesAsync(cancellationToken);
            
            return new DeviceDto
            {
                Id = device.Id,
                Name = device.Name,
                SerialNumber = device.SerialNumber,
                Type = device.Type.ToString(),
                SensorType = device.SensorType,
                IsActive = device.IsActive,
                MqttTopic = device.MqttTopic
            };
        }
    }
}
