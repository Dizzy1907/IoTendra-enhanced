namespace IoTendra.Application.Common.Interfaces
{
    public enum CommandResult
    {
        /// <summary>The board reported the requested state.</summary>
        Done,
        NotFound,
        /// <summary>The command could not be handed to the MQTT broker.</summary>
        NotSent,
        /// <summary>No report from the board in time.</summary>
        NoReply,
        /// <summary>The board answered, but with the other state.</summary>
        Refused,
        /// <summary>Automations may not do this (unlock a door).</summary>
        Blocked
    }

    /// <summary>The one way to switch a device. Stored state changes only when a board reports it.</summary>
    public interface IDeviceCommands
    {
        Task<CommandResult> SetAsync(Guid deviceId, bool on, CancellationToken cancellationToken = default);

        /// <summary>For rules and scheduled scenes: like SetAsync, never unlocks a door, and raises an alert when it fails.</summary>
        Task<CommandResult> RunAutomationAsync(Guid deviceId, bool on, string source);

        /// <summary>A board said what state a device is in (a reply to a command, or on its own).</summary>
        Task ReportAsync(string deviceTopic, bool on, string? commandId);
    }
}
