namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Interface for publishing MQTT messages to control physical devices
    /// </summary>
    public interface IMqttPublisher
    {
        /// <summary>
        /// Publishes a command to control a device via MQTT
        /// </summary>
        /// <param name="topic">The MQTT topic (e.g., "home/commands/hall/door/1")</param>
        /// <param name="command">The command (e.g., "ON", "OFF", "TOGGLE")</param>
        /// <param name="value">Optional value for the command</param>
        Task PublishCommandAsync(string topic, string command, object? value = null);

        /// <summary>
        /// Publishes an alert to trigger buzzers on connected devices
        /// </summary>
        /// <param name="alertActive">True to activate buzzer, false to deactivate</param>
        Task PublishAlertAsync(bool alertActive);
    }
}
