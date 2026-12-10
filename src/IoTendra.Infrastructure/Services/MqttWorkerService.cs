using IoTendra.Application.Features.Readings;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Configuration;
using MQTTnet;
using MQTTnet.Client;
using MQTTnet.Extensions.ManagedClient;
using MQTTnet.Packets; // <-- BU ÇOK ÖNEMLİ (Filtreler için)
using System.Text;
using System.Text.Json;
using IoTendra.Infrastructure.Services.PayloadProcessors;
using IoTendra.Application.Features.Readings.Commands;
using MediatR;
using IoTendra.Application.Common.Services;
using IoTendra.Application.Common.Interfaces;

namespace IoTendra.Infrastructure.Services
{
    public class MqttWorkerService : BackgroundService
    {
        private readonly IManagedMqttClient _mqttClient;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<MqttWorkerService> _logger;
        private readonly IConfiguration _configuration;

        public MqttWorkerService(IServiceScopeFactory scopeFactory, ILogger<MqttWorkerService> logger, IConfiguration configuration)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
            _configuration = configuration;
            _mqttClient = new MqttFactory().CreateManagedMqttClient();
        }

        private async Task HandleMessage(MqttApplicationMessageReceivedEventArgs e)
        {
            var topic = e.ApplicationMessage.Topic;
            var payload = Encoding.UTF8.GetString(e.ApplicationMessage.PayloadSegment);
            
            _logger.LogDebug($"📥 MESAJ YAKALANDI: {topic} | İçerik: {payload}");

            try
            {
                if (topic.StartsWith(StatusPrefix, StringComparison.Ordinal))
                {
                    await HandleStateReport(topic[StatusPrefix.Length..], payload);
                    return;
                }

                using (var scope = _scopeFactory.CreateScope())
                {
                    var processors = scope.ServiceProvider.GetServices<ISensorPayloadProcessor>();
                    var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();

                    var jsonDoc = JsonDocument.Parse(payload);
                    var root = jsonDoc.RootElement;

                    if (!root.TryGetAnyCase("DeviceName", out var deviceNameElement) || deviceNameElement.GetString() == null)
                    {
                        _logger.LogWarning("Gelen MQTT mesajında 'DeviceName' bulunamadı.");
                        return;
                    }
                    var deviceName = deviceNameElement.GetString()!;

                    var commands = new List<CreateReadingCommand>();
                    foreach (var processor in processors)
                    {
                        try
                        {
                            if (processor.TryProcess(root, deviceName, out var command))
                                commands.Add(command);
                        }
                        catch (Exception ex) // one odd value must not hide the other readings in the same message
                        {
                            _logger.LogWarning("Ignored a value from {Device} ({Processor}): {Message}", deviceName, processor.SensorDataKey, ex.Message);
                        }
                    }

                    if (!commands.Any())
                    {
                        _logger.LogWarning($"'{deviceName}' cihazından gelen mesaj için uygun bir işlemci bulunamadı.");
                        return;
                    }
                        
                    // Tüm komutları işle
                    await ReadingBatch.SendAllAsync(commands, async command =>
                    {
                        var id = await mediator.Send(command);
                        if (id != Guid.Empty)
                            _logger.LogDebug($"✅ Veritabanına Yazıldı. ID: {id}, Cihaz: {command.DeviceName}, Değer: {command.Value} {command.Unit}");
                        return id;
                    }, (command, ex) => _logger.LogError($"❌ Okuma işlenemedi ({command.DeviceName}): {ex.Message}"));
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"❌ Mesaj İşleme Hatası: {ex.Message}");
            }
        }
        
        private const string StatusPrefix = "home/status/";

        /// <summary>{"State":"ON"|"OFF","CommandId":"..."} on home/status/{deviceTopic}. CommandId is absent for unasked reports.</summary>
        private async Task HandleStateReport(string deviceTopic, string payload)
        {
            if (!MqttPayload.TryParseStateReport(payload, out var on, out var commandId))
            {
                _logger.LogWarning("Ignored report without ON/OFF state on {Topic}", deviceTopic);
                return;
            }
            using var scope = _scopeFactory.CreateScope();
            await scope.ServiceProvider.GetRequiredService<IDeviceCommands>().ReportAsync(deviceTopic, on, commandId);
        }

        // MQTT mesajı için DTO sınıfı - ARTIK KULLANILMIYOR
        // private class SensorDataDto ...

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("🚀 MQTT Servisi Başlatılıyor...");

            // Mesaj olayını bağla
            _mqttClient.ApplicationMessageReceivedAsync += HandleMessage;

            // Bağlantı olaylarını bağla
            _mqttClient.ConnectedAsync += async e => 
            {
                _logger.LogInformation("🔗 Broker'a Bağlanıldı! Abonelikler yenileniyor...");
                
                // --- KESİN ÇÖZÜM: Topic Filter Builder Kullanımı ---
                await _mqttClient.SubscribeAsync(new List<MqttTopicFilter>
                {
                    new MqttTopicFilterBuilder()
                        .WithTopic("home/sensors/#")
                        .WithQualityOfServiceLevel(MQTTnet.Protocol.MqttQualityOfServiceLevel.AtLeastOnce)
                        .Build(),
                    new MqttTopicFilterBuilder()
                        .WithTopic(StatusPrefix + "#")
                        .WithQualityOfServiceLevel(MQTTnet.Protocol.MqttQualityOfServiceLevel.AtLeastOnce)
                        .Build()
                });

                _logger.LogInformation("👂 Abonelik Tamamlandı: home/sensors/#");
            };

            _mqttClient.ConnectingFailedAsync += async e => 
                _logger.LogError($"❌ Bağlantı Başarısız: {e.Exception.Message}");

            // Ayarlar
            var mqttHost = _configuration["Mqtt:Host"] ?? "127.0.0.1";
            var mqttPort = int.Parse(_configuration["Mqtt:Port"] ?? "1883");
            var mqttUsername = _configuration["Mqtt:Username"] ?? "admin";
            var mqttPassword = _configuration["Mqtt:Password"] ?? throw new InvalidOperationException("Mqtt:Password is not set.");

            var options = new ManagedMqttClientOptionsBuilder()
               .WithAutoReconnectDelay(TimeSpan.FromSeconds(5))
               .WithClientOptions(new MqttClientOptionsBuilder()
                   .WithClientId("IoTendra_Backend_Listener")
                   .WithTcpServer(mqttHost, mqttPort)
                   .WithCredentials(mqttUsername, mqttPassword)
                   .Build())
               .Build();

            await _mqttClient.StartAsync(options);

            // Servisi canlı tut
            while (!stoppingToken.IsCancellationRequested)
            {
                await Task.Delay(1000, stoppingToken);
            }
        }
    }
}