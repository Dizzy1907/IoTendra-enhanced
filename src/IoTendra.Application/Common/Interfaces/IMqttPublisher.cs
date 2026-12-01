namespace IoTendra.Application.Common.Interfaces
{
    /// <summary>
    /// Interface for publishing MQTT messages to control physical devices
    /// </summary>
    public interface IMqttPublisher
    {
        /// <summary>
        /// Publishes {"Command":"ON"|"OFF","CommandId":...} to home/commands/{deviceTopic}.
        /// Throws when the broker cannot be reached.
        /// </summary>
        Task PublishCommandAsync(string deviceTopic, string command, string commandId);

        /// <summary>
        /// Publishes an alert to trigger buzzers on connected devices
        /// </summary>
        /// <param name="alertActive">True to activate buzzer, false to deactivate</param>
        Task PublishAlertAsync(bool alertActive);
    }
}
