using MediatR;
using IoTendra.Application.Common.Interfaces;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace IoTendra.Application.Features.Devices.Commands.ControlDevice
{
    /// <summary>"on"/"open" or "off"/"close". There is no toggle: two people tapping at once must not cancel out.</summary>
    public record ControlDeviceCommand(Guid DeviceId, string Command) : IRequest<CommandResult>
    {
        public static bool? Wanted(string? command) => command?.ToLowerInvariant() switch
        {
            "on" or "open" => true,
            "off" or "close" => false,
            _ => null
        };
    }

    public class ControlDeviceCommandHandler : IRequestHandler<ControlDeviceCommand, CommandResult>
    {
        private readonly IDeviceCommands _devices;

        public ControlDeviceCommandHandler(IDeviceCommands devices)
        {
            _devices = devices;
        }

        public Task<CommandResult> Handle(ControlDeviceCommand request, CancellationToken cancellationToken) =>
            _devices.SetAsync(request.DeviceId, ControlDeviceCommand.Wanted(request.Command)!.Value, cancellationToken);
    }
}
