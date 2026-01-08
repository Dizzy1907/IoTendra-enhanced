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
            
            _logger.LogInformation($"📥 MESAJ YAKALANDI: {topic} | İçerik: {payload}");

            try
            {
                using (var scope = _scopeFactory.CreateScope())
                {
                    var processors = scope.ServiceProvider.GetServices<ISensorPayloadProcessor>();
                    var mediator = scope.ServiceProvider.GetRequiredService<IMediator>();

                    var jsonDoc = JsonDocument.Parse(payload);
                    var root = jsonDoc.RootElement;

                    if (!root.TryGetProperty("DeviceName", out var deviceNameElement) || deviceNameElement.GetString() == null)
                    {
                        _logger.LogWarning("Gelen MQTT mesajında 'DeviceName' bulunamadı.");
                        return;
                    }
                    var deviceName = deviceNameElement.GetString()!;

                    var commands = new List<CreateReadingCommand>();
                    foreach (var processor in processors)
                    {
                        if (processor.TryProcess(root, deviceName, out var command))
                        {
                            commands.Add(command);
                        }
                    }

                    if (!commands.Any())
                    {
                        _logger.LogWarning($"'{deviceName}' cihazından gelen mesaj için uygun bir işlemci bulunamadı.");
                        return;
                    }
                        
                    // Tüm komutları işle
                    foreach (var command in commands)
                    {
                        var id = await mediator.Send(command);
                        _logger.LogInformation($"✅ Veritabanına Yazıldı. ID: {id}, Cihaz: {command.DeviceName}, Değer: {command.Value} {command.Unit}");

                        // Trigger Smart Scenes / Automations
                        try 
                        {
                            var executor = scope.ServiceProvider.GetRequiredService<ISmartSceneExecutor>();
                            await executor.EvaluateSensorReadingAsync(command.DeviceName, command.Value, command.Unit);
                        }
                        catch (Exception ex)
                        {
                            _logger.LogError($"Smart Scene Execution Failed: {ex.Message}");
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"❌ Mesaj İşleme Hatası: {ex.Message}");
            }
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
            var mqttPassword = _configuration["Mqtt:Password"] ?? "123456";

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