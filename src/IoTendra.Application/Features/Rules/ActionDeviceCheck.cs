using IoTendra.Application.Common.Exceptions;
using IoTendra.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Application.Features.Rules
{
    public static class ActionDeviceCheck
    {
        /// <summary>A rule on a device that does not exist would be saved and then never fire, with no error.</summary>
        public static async Task EnsureAsync(IApplicationDbContext context, string? actionDevice, CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(actionDevice) || actionDevice is "System" or "SystemAlert") return;
            if (!await context.Devices.AnyAsync(d => d.Name == actionDevice, cancellationToken))
                throw new ValidationException($"There is no device called '{actionDevice}'.");
        }
    }
}
