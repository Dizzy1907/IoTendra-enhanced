using System.Text.Json;
using IoTendra.Application.DTOs;
using IoTendra.Domain.Entities;

namespace IoTendra.Application.Common
{
    public static class SceneAccess
    {
        private static readonly JsonSerializerOptions AnyCase = new() { PropertyNameCaseInsensitive = true };

        /// <summary>
        /// May this user see and switch the scene? The scene must allow the role, and a Child also needs
        /// every device the scene moves to be in one of their rooms.
        /// </summary>
        public static bool CanUse(SmartScene scene, Role role, IEnumerable<Device> allDevices, ICollection<Guid> accessible)
        {
            if (!scene.IsVisibleTo(role)) return false;
            if (role.Type != RoleType.Child) return true;

            var devices = allDevices.ToList();
            if (devices.Any(d => d.Id == scene.TargetDeviceId && !accessible.Contains(d.Id))) return false;

            SmartSceneConfig? config = null;
            if (!string.IsNullOrEmpty(scene.ConfigJson))
            {
                try { config = JsonSerializer.Deserialize<SmartSceneConfig>(scene.ConfigJson, AnyCase); }
                catch (JsonException) { return false; } // can't tell what it moves
            }

            foreach (var action in config?.Triggers?.SelectMany(t => t.Actions ?? new()) ?? Enumerable.Empty<SceneAction>())
            {
                // Found the same way the scheduler finds it: by ID, else by name.
                var target = Guid.TryParse(action.DeviceId, out var id)
                    ? devices.FirstOrDefault(d => d.Id == id)
                    : devices.FirstOrDefault(d => d.Name == action.DeviceName);
                if (target != null && !accessible.Contains(target.Id)) return false;
            }
            return true;
        }
    }
}
