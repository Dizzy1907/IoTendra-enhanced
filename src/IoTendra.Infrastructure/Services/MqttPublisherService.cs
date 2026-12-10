using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MQTTnet;
using MQTTnet.Client;
using IoTendra.Application.Common.Interfaces;
using System.Text;
using System.Text.Json;

namespace IoTendra.Infrastructure.Services
{
    /// <summary>
    /// Service for publishing MQTT messages to control physical devices (Arduino, ESP32, etc.)
    /// </summary>
    public class MqttPublisherService : IMqttPublisher, IDisposable
    {
        private readonly IMqttClient _mqttClient;
        private readonly ILogger<MqttPublisherService> _logger;
        private readonly IConfiguration _configuration;
        private bool _isConnected = false;
        private readonly SemaphoreSlim _connecting = new(1, 1);

        public MqttPublisherService(ILogger<MqttPublisherService> logger, IConfiguration configuration)
        {
            _logger = logger;
            _configuration = configuration;
            _mqttClient = new MqttFactory().CreateMqttClient();
        }

        private async Task EnsureConnectedAsync()
        {
            // Several commands can start at once; MQTTnet throws if two of them connect together.
            await _connecting.WaitAsync();
            try { await ConnectIfNeededAsync(); }
            finally { _connecting.Release(); }
        }

        private async Task ConnectIfNeededAsync()
        {
            if (_isConnected && _mqttClient.IsConnected) return;

            var mqttHost = _configuration["Mqtt:Host"] ?? "127.0.0.1";
            var mqttPort = int.Parse(_configuration["Mqtt:Port"] ?? "1883");
            var mqttUsername = _configuration["Mqtt:Username"] ?? "admin";
            var mqttPassword = _configuration["Mqtt:Password"] ?? throw new InvalidOperationException("Mqtt:Password is not set.");

            var options = new MqttClientOptionsBuilder()
                .WithClientId($"IoTendra_Publisher_{Guid.NewGuid():N}")
                .WithTcpServer(mqttHost, mqttPort)
                .WithCredentials(mqttUsername, mqttPassword)
                .Build();

            try
            {
                await _mqttClient.ConnectAsync(options);
                _isConnected = true;
                _logger.LogInformation("MQTT Publisher connected to {Host}:{Port}", mqttHost, mqttPort);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to connect MQTT Publisher to {Host}:{Port}", mqttHost, mqttPort);
                throw;
            }
        }

        public async Task PublishCommandAsync(string deviceTopic, string command, string commandId)
        {
            await EnsureConnectedAsync();

            var commandTopic = $"home/commands/{deviceTopic}";

            var payload = new
            {
                Command = command.ToUpper(),
                CommandId = commandId,
                Timestamp = DateTime.UtcNow
            };

            var message = new MqttApplicationMessageBuilder()
                .WithTopic(commandTopic)
                .WithPayload(JsonSerializer.Serialize(payload))
                .WithQualityOfServiceLevel(MQTTnet.Protocol.MqttQualityOfServiceLevel.AtLeastOnce)
                .WithRetainFlag(false)
                .Build();

            try
            {
                await _mqttClient.PublishAsync(message);
                _logger.LogInformation("Published command to {Topic}: {Command}", commandTopic, command);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to publish command to {Topic}", commandTopic);
                throw;
            }
        }

        public async Task PublishAlertAsync(bool alertActive)
        {
            await EnsureConnectedAsync();

            var alertTopic = "home/alerts/buzzer";

            var payload = new
            {
                Alert = alertActive,
                Command = alertActive ? "ON" : "OFF",
                Timestamp = DateTime.UtcNow
            };

            var message = new MqttApplicationMessageBuilder()
                .WithTopic(alertTopic)
                .WithPayload(JsonSerializer.Serialize(payload))
                .WithQualityOfServiceLevel(MQTTnet.Protocol.MqttQualityOfServiceLevel.AtLeastOnce)
                .WithRetainFlag(true) // Retain so new devices get the alert state
                .Build();

            try
            {
                await _mqttClient.PublishAsync(message);
                _logger.LogInformation("Published alert state: {AlertActive}", alertActive);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to publish alert state");
                throw;
            }
        }

        public void Dispose()
        {
            if (_mqttClient.IsConnected)
            {
                _mqttClient.DisconnectAsync().Wait();
            }
            _mqttClient.Dispose();
        }
    }
}
