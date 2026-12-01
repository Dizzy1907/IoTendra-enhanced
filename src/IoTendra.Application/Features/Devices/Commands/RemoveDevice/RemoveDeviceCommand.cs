using System.Text.Json;
using IoTendra.Application.Common.Interfaces;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Devices.Commands.RemoveDevice
{
    public record DeviceUsage(List<string> Rules, List<string> Scenes);

    /// <summary>What removing the device would touch. Null when there is no such device.</summary>
    public record GetDeviceUsageQuery(Guid DeviceId) : IRequest<DeviceUsage?>;

    /// <summary>Deletes the device and its rules, and takes it out of scenes (the scenes stay).</summary>
    public record RemoveDeviceCommand(Guid DeviceId) : IRequest<bool>;

    public class RemoveDeviceHandler :
        IRequestHandler<GetDeviceUsageQuery, DeviceUsage?>,
        IRequestHandler<RemoveDeviceCommand, bool>
    {
        private static readonly JsonSerializerOptions AnyCase = new() { PropertyNameCaseInsensitive = true };
        private readonly IApplicationDbContext _context;

        public RemoveDeviceHandler(IApplicationDbContext context) => _context = context;

        public async Task<DeviceUsage?> Handle(GetDeviceUsageQuery request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == request.DeviceId, cancellationToken);
            if (device == null) return null;
            var rules = await RulesOf(device, cancellationToken);
            var scenes = await ScenesUsing(device, cancellationToken);
            return new DeviceUsage(rules.Select(r => r.Name).ToList(), scenes.Select(s => s.Scene.Name).ToList());
        }

        public async Task<bool> Handle(RemoveDeviceCommand request, CancellationToken cancellationToken)
        {
            var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == request.DeviceId, cancellationToken);
            if (device == null) return false;

            _context.AutomationRules.RemoveRange(await RulesOf(device, cancellationToken));
            foreach (var (scene, config) in await ScenesUsing(device, cancellationToken))
            {
                foreach (var trigger in config.Triggers) trigger.Actions.RemoveAll(a => Targets(a, device));
                scene.UpdateConfig(JsonSerializer.Serialize(config));
            }
            _context.Devices.Remove(device);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        }

        private Task<List<AutomationRule>> RulesOf(Device device, CancellationToken cancellationToken) =>
            _context.AutomationRules
                .Where(r => r.TriggerDevice == device.Name || r.ActionDevice == device.Name)
                .ToListAsync(cancellationToken);

        private async Task<List<(SmartScene Scene, SmartSceneConfig Config)>> ScenesUsing(Device device, CancellationToken cancellationToken)
        {
            var found = new List<(SmartScene, SmartSceneConfig)>();
            foreach (var scene in await _context.SmartScenes.ToListAsync(cancellationToken))
            {
                if (string.IsNullOrEmpty(scene.ConfigJson)) continue;
                SmartSceneConfig? config;
                try { config = JsonSerializer.Deserialize<SmartSceneConfig>(scene.ConfigJson, AnyCase); }
                catch (JsonException) { continue; }
                if (config?.Triggers?.Any(t => t.Actions?.Any(a => Targets(a, device)) == true) == true)
                    found.Add((scene, config));
            }
            return found;
        }

        // Scenes find a device by ID; older ones saved only the name.
        private static bool Targets(SceneAction action, Device device) =>
            Guid.TryParse(action.DeviceId, out var id) ? id == device.Id : action.DeviceName == device.Name;
    }
}
