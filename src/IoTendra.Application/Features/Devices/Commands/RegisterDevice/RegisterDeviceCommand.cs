using System;
using MediatR;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Constants;
using IoTendra.Domain.Entities;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.RegisterDevice
{
    /// <summary>An Admin adds a device. The server makes the serial number and the board address.</summary>
    public record RegisterDeviceCommand(string Name, DeviceType Type, string Kind, Guid RoomId) : IRequest<DeviceDto>;

    public class RegisterDeviceCommandHandler : IRequestHandler<RegisterDeviceCommand, DeviceDto>
    {
        private readonly IApplicationDbContext _context;

        public RegisterDeviceCommandHandler(IApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>Throws InvalidOperationException with a message for the user when the input is refused.</summary>
        public async Task<DeviceDto> Handle(RegisterDeviceCommand request, CancellationToken cancellationToken)
        {
            var name = (request.Name ?? "").Trim();
            if (name.Length == 0) throw new InvalidOperationException("Enter a device name.");
            if (name.Length > 60) throw new InvalidOperationException("The name is too long (60 letters at most).");
            if (!Enum.IsDefined(request.Type) || !DeviceKinds.IsValid(request.Type, request.Kind))
                throw new InvalidOperationException("Choose what kind of device it is.");
            var room = await _context.SubAccounts.FirstOrDefaultAsync(r => r.Id == request.RoomId, cancellationToken)
                ?? throw new InvalidOperationException("Choose a room.");

            var lower = name.ToLowerInvariant(); // not ToLower(): on a Turkish computer "I" would become "ı", which SQLite never gives
            var sensorAddress = "home/" + name;
            if (await _context.Devices.AnyAsync(d => d.Name.ToLower() == lower || d.MqttTopic == sensorAddress, cancellationToken))
                throw new InvalidOperationException("A device already uses this name.");

            // A sensor is recognised by the name its board sends; an actuator gets a command address.
            var topic = request.Type == DeviceType.Sensor
                ? sensorAddress
                : DeviceKinds.NewAddress(room.Name, request.Kind, await _context.Devices.Select(d => d.MqttTopic).ToListAsync(cancellationToken));

            var device = new Device(name, Guid.NewGuid().ToString().ToUpper(), topic, request.Type, sensorType: request.Kind);
            device.AssignToSubAccount(room.Id);
            device.Deactivate(); // off until its board says otherwise

            _context.Devices.Add(device);
            // The alert when a sensor goes quiet (see OfflineSensors). A dead smoke detector must not look like a quiet one.
            if (request.Type == DeviceType.Sensor) _context.AutomationRules.Add(AutomationRule.CreateHealthCheckRule(name, 5));
            await _context.SaveChangesAsync(cancellationToken);

            return new DeviceDto
            {
                Id = device.Id,
                Name = device.Name,
                SerialNumber = device.SerialNumber,
                Type = device.Type.ToString(),
                SensorType = device.SensorType,
                SubAccountId = device.SubAccountId,
                IsActive = device.IsActive,
                MqttTopic = device.MqttTopic
            };
        }
    }
}
