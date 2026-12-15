[English](README.md) | **Türkçe**

# IoTendra

Bir akıllı ev sistemi: ESP32 kartları sensör verilerini MQTT ile gönderir, .NET API bunları saklar ve kuralları çalıştırır, web uygulaması da evi kontrol edebildiğiniz bir kat planı olarak gösterir.

## Teşekkür ve kaynak

IoTendra, üç öğrencinin bitirme projesi olarak başladı. Bu depo, benim geliştirdiğim sürümdür.

## Neler yapar

- **Kat planı:** bir odaya tıklayınca sensörleri görür, ışık, pencere, perde ve kapıları kontrol edersiniz. Admin planı yeniden düzenleyebilir.
- **Güvenlik alarmları:** duman ve su kaçağı, kural gerekmeden her zaman alarm verir.
- **Kurallar:** bir sensör sınırı geçince veya veri göndermeyi kesince birine haber verir ya da bir cihazı açıp kapatır.
- **Sahneler:** birkaç cihazı birden, elle veya belirli bir saatte değiştirir.
- **Onaylı kontrol:** bir cihaz, yeni durumunu ancak kartı cevap verdikten sonra gösterir.
- **Roller:** Admin evi yönetir, Adult sahneleri yönetir, Child yalnızca izin verilen odaları görür.
- **Bildirimler:** uygulama içinde; ayarlandıysa e-posta veya SMS ile de.
- **Kolaylık:** açık ve koyu tema, dört vurgu rengi, renk körlüğü modu, telefon görünümü ve sesli gezinme.

## Parçalar nasıl bağlanır

```
ESP32 kartları  <── MQTT ──>  Mosquitto  <──>  .NET 8 API  <── REST + SignalR ──>  Angular web uygulaması
                                                 │    │
                                            SQLite    MongoDB
                           (kullanıcı, cihaz, kural)  (okumalar, işlem kaydı)
```

| Parça | Kullanılan teknoloji |
|---|---|
| API | .NET 8, MediatR, Entity Framework Core, SignalR, MQTTnet |
| Web uygulaması | Angular 19, Chart.js |
| Veri | SQLite ve MongoDB 7 |
| Broker | Mosquitto 2, şifre ve erişim listesiyle |
| Kartlar | ESP32 (Arduino) |

## Hızlı başlangıç

.NET 8 SDK, Node.js ve Docker Desktop gerekir. Önce broker şifreleri ve API'nin gizli ayarları oluşturulmalıdır; bu yüzden [kurulum rehberini](SETUP.md) izleyin.

## Belgeler

Ayrıntılı belgeler İngilizcedir.

- [Kurulum rehberi](SETUP.md): kurma, ayarlama, çalıştırma ve test
- [MQTT ve kural referansı](docs/MQTT.md): mesaj biçimleri, alarmlar, cihaz komutları
- [Arduino rehberi](arduino/README.md): kodlar ve kablolama

## Kod kuralları

- Web katmanı (`Api`) ince kalır: gerçek kuralı olan bir değişiklik `Application` içindeki bir MediatR işleyicisine yazılır. Basit okuma ve düzenlemeler denetleyicide `IApplicationDbContext` kullanabilir.
- Hatalar İngilizce olarak `{ "message": "..." }` biçiminde döner.
- Oturum açan kişinin kimliği `User.UserId()` ile alınır.
- Biçim kuralları `.editorconfig` dosyasındadır.

## Klasör yapısı

```
src/        API (Api, Application, Domain, Infrastructure)
frontend/   Angular web uygulaması
arduino/    ESP32 kodları
mosquitto/  broker ayarları
tools/      sahte ev, uçtan uca kontrol, test betikleri
tests/      backend testleri
docs/       referans
```
