# 🏠 IoTendra - Akıllı Ev IoT Platformu

**IoTendra**, MQTT tabanlı gerçek zamanlı sensör takip sistemi, otomasyon motoru ve kat planı üzerinden oda kontrolü sunan modern bir **Akıllı Ev Yönetim Platformu**'dur.

> **Proje Durumu**: ✅ Aktif Geliştirme | 🎓 Bitirme Projesi | 📱 Multi-Platform (Web + Mobile)

---

## 📑 İçindekiler

- [Genel Bakış](#genel-bakış)
- [Mimari](#-mimari)
- [Özellikler](#-özellikler)
- [Desteklenen Sensörler](#-desteklenen-sensörler)
- [Kurulum](#-kurulum)
- [Kullanım](#-kullanım)
- [Yapılan Değişiklikler](#-yapılan-değişiklikler)
- [Gelecek Özellikler](#-gelecek-özellikler)
- [Teknoloji Stack](#-teknoloji-stack)
- [Proje Yapısı](#-proje-yapısı)
- [Katkıda Bulunma](#-katkıda-bulunma)

---

## 🎯 Genel Bakış

IoTendra, modern akıllı ev sistemleri için tasarlanmış, **kurumsal düzeyde** bir IoT platformudur. Fiziksel sensörlerden veri toplar, gerçek zamanlı analiz yapar, otomasyon kuralları çalıştırır ve kullanıcılara evin **kat planı** üzerinden sade bir kontrol deneyimi sunar.

### ✨ Ne Yapabilirsiniz?

- 🌡️ **Gerçek Zamanlı Sensör Takibi**: Sıcaklık, nem, hareket, kapı, ışık, CO2, su kaçağı ve perde durumu
- 🤖 **Otomasyon Kuralları**: "Eğer sıcaklık 25°C'nin üzerindeyse, klimayı aç" gibi karmaşık kurallar
- 🏠 **Kat Planı Ana Sayfası**: Odalar plan üzerinde; odaya tıklayınca ışık, pencere (Sol/Sağ), perde, kapı ve sensörler yan panelde açılır. Admin planı "Düzeni düzenle" ile taşıyıp boyutlandırabilir (klavye ile de)
- 🎨 **Temalar**: Açık / Koyu / Sistem modu, Amber, Sage, Sky ve Rose vurgu renkleri; kullanıcı başına kaydedilir
- 👁️ **Renk Körlüğü Modu**: Durumlar renge ek olarak ikon, desen ve kelimeyle gösterilir
- 🎙️ **Sesli Komutlar**: "Mutfak", "Salon", "Ayarlar" gibi sesli navigasyon
- 📱 **Çoklu Platform**: Angular Web App + Flutter Mobile App (iOS & Android)
- 👥 **Rol Tabanlı Erişim (RBAC)**: Admin, Adult ve Child rolleri; Child yalnızca izin verilen odaları görür
- 🔔 **Gerçek Zamanlı Bildirimler**: SignalR ile anlık uyarılar ve durum değişiklikleri

---

## 🏗️ Mimari

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND KATMANI                         │
├────────────────────┬────────────────────────────────────────┤
│  Angular 19 Web    │  Flutter Mobile (iOS/Android)          │
│  - Floor plan      │  - Real-time Sensor Charts             │
│  - Dashboard       │  - MQTT Subscriptions                  │
│  - Voice Control   │  - Push Notifications                  │
└────────────────────┴────────────────────────────────────────┘
                              ▲
                              │ REST API + SignalR WebSocket
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  BACKEND KATMANI (.NET 9)                    │
├─────────────────────────────────────────────────────────────┤
│  IoTendra.Api (Web API)                                      │
│  ├── JWT Authentication                                      │
│  ├── SignalR Hub (Real-time)                                 │
│  ├── Swagger Documentation                                   │
│  └── Global Exception Handler                               │
├─────────────────────────────────────────────────────────────┤
│  IoTendra.Application (Business Logic)                       │
│  ├── MediatR Commands/Queries                               │
│  ├── FluentValidation                                        │
│  ├── Automation Rule Engine                                  │
│  └── CQRS Pattern                                            │
├─────────────────────────────────────────────────────────────┤
│  IoTendra.Infrastructure (Data & Services)                   │
│  ├── MQTT Worker Service                                     │
│  ├── Payload Processors (9 sensor types)                     │
│  ├── MongoDB Repository (Time-Series)                        │
│  ├── SQLite Repository (EF Core)                             │
│  └── Email Service, Audit Logger                            │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ MQTT Messages
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     IoT KATMANI                              │
├─────────────────────────────────────────────────────────────┤
│  Mosquitto MQTT Broker (Port 1883)                           │
│  ↓                                                            │
│  Fiziksel Sensörler (ESP32, Arduino, vb.)                    │
│  - Temperature (DHT22)                                        │
│  - Motion (PIR)                                               │
│  - Light (LDR)                                                │
│  - CO2/Smoke (MQ-135)                                         │
│  - Water Leak (Water Sensor)                                 │
│  - Curtain (Servo Motor)                                      │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   VERİTABANI KATMANI                         │
├────────────────────┬────────────────────────────────────────┤
│  MongoDB           │  SQLite (EF Core)                       │
│  - SensorReading   │  - User, Role, Permission              │
│  - AuditLog        │  - Device, SubAccount (Oda)             │
│  (Time-Series)     │  - AutomationRule, Scene               │
└────────────────────┴────────────────────────────────────────┘
```

### 🎨 Mimari Prensipler

- ✅ **Clean Architecture** (Domain-Centric)
- ✅ **SOLID Principles**
- ✅ **CQRS** (Command Query Responsibility Segregation)
- ✅ **Repository Pattern**
- ✅ **Dependency Injection**
- ✅ **Strategy Pattern** (Payload Processors)
- ✅ **Observer Pattern** (SignalR)

---

## ✨ Özellikler

### 🎛️ Backend Özellikleri

| Özellik | Açıklama | Durum |
|---------|----------|-------|
| **MQTT Entegrasyonu** | Fiziksel sensörlerden veri toplama | ✅ |
| **SignalR Hub** | Gerçek zamanlı bildirimler ve durum güncellemeleri | ✅ |
| **Otomasyon Motoru** | Koşullu kurallar (If-Then-Else) | ✅ |
| **RBAC** | Rol tabanlı erişim kontrolü (Admin, Adult, Child) | ✅ |
| **JWT Auth** | Güvenli kimlik doğrulama | ✅ |
| **Hybrid Database** | MongoDB (sensor data) + SQLite (reference data) | ✅ |
| **Health Checks** | `/health` endpoint ile sistem sağlığı kontrolü | ✅ |
| **Swagger UI** | Otomatik API dokümantasyonu | ✅ |
| **Email Notifications** | Kritik olaylar için e-posta uyarıları | ✅ |
| **Audit Logging** | Tüm işlemlerin kaydı (MongoDB) | ✅ |
| **Serilog** | Yapılandırılmış loglama | ✅ |

### 🖥️ Frontend Özellikleri

| Özellik | Açıklama | Durum |
|---------|----------|-------|
| **Kat Planı** | Odalar plan üzerinde, oda paneli (yan panel / telefonda alt sayfa) | ✅ |
| **Plan Düzenleme** | Admin: sürükle, boyutlandır, ızgaraya hizala, çakışma engeli; ok tuşları / Shift+ok | ✅ |
| **Temalar** | Açık / Koyu / Sistem, Amber, Sage, Sky, Rose vurgu | ✅ |
| **Renk Körlüğü Modu** | Durumlar ikon, desen ve kelimeyle de gösterilir | ✅ |
| **Sesli Komutlar** | Web Speech API ile navigasyon | ✅ |
| **Sahneler** | Sahne listesi, oluşturma ve düzenleme | ✅ |
| **Kurallar ve Etkinlik** | Otomasyon kuralları ve işlem kaydı (Admin) | ✅ |
| **Ayarlar** | Cihazlar, odalar, kullanıcılar ve roller (Admin) | ✅ |
| **Responsive ve Erişilebilir** | 375 px'e kadar, klavye ile kullanılabilir, WCAG AA kontrast | ✅ |

### 📱 Mobile App Özellikleri (Flutter)

- ✅ iOS & Android desteği
- ✅ Gerçek zamanlı sensör grafikleri (fl_chart)
- ✅ MQTT bağlantısı (mqtt_client)
- ✅ Push bildirimleri (firebase_messaging)
- ✅ Offline mode (local cache)

---

## 🔌 Desteklenen Sensörler

IoTendra, **9 farklı sensör tipini** desteklemektedir. Her sensör için özel bir `PayloadProcessor` implementasyonu mevcuttur:

| # | Sensör Tipi | Processor | MQTT Topic | Örnek Payload | Açıklama |
|---|-------------|-----------|------------|---------------|----------|
| 1 | 🌡️ **Temperature** | `TemperatureProcessor` | `home/sensors/temperature` | `{"deviceId": 1, "temperature": 23.5}` | Sıcaklık sensörü (DHT22, DS18B20) |
| 2 | 🚶 **Motion** | `MotionProcessor` | `home/sensors/motion` | `{"deviceId": 2, "motion": 1}` | Hareket sensörü (PIR) |
| 3 | 💧 **Water Leak** | `WaterLeakProcessor` | `home/sensors/waterleak` | `{"deviceId": 3, "waterDetected": true}` | Su kaçağı sensörü |
| 4 | 🪟 **Curtain** | `CurtainProcessor` | `home/sensors/curtain` | `{"deviceId": 4, "state": "open"}` | Perde kontrolörü (Servo) |
| 5 | 💡 **Light** | `LightProcessor` | `home/sensors/light` | `{"deviceId": 5, "light": 80}` | Işık sensörü (LDR) |
| 6 | 🌫️ **CO2** | `CO2Processor` | `home/sensors/co2smoke` | `{"deviceId": 6, "co2": 450}` | CO2 sensörü (MQ-135) |
| 7 | 🚪 **Door** | `DoorProcessor` | `home/sensors/door` | `{"deviceId": 7, "state": "closed"}` | Kapı sensörü (Reed Switch) |
| 8 | 💨 **Smoke** | `SmokeProcessor` | `home/sensors/smoke` | `{"deviceId": 8, "smoke": 0}` | Duman sensörü (MQ-2) |
| 9 | 💧 **Humidity** | `HumidityProcessor` | `home/sensors/humidity` | `{"deviceId": 9, "humidity": 65}` | Nem sensörü (DHT22) |

### 📦 Fiziksel Donanım Entegrasyonu

Sensörler, **ESP32/Arduino** kartlarına bağlanarak MQTT Broker'a (Mosquitto) veri gönderir:

```cpp
// ESP32 örnek kod (Sıcaklık sensörü)
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define MQTT_BROKER "192.168.1.100" // Backend IP
#define MQTT_PORT 1883
#define MQTT_TOPIC "home/sensors/temperature"

WiFiClient espClient;
PubSubClient mqtt(espClient);
DHT dht(4, DHT22); // Pin 4

void loop() {
  float temp = dht.readTemperature();
  String payload = "{\"deviceId\": 1, \"temperature\": " + String(temp) + "}";
  mqtt.publish(MQTT_TOPIC, payload.c_str());
  delay(3000); // 3 saniyede bir gönder
}
```

---

## 🚀 Kurulum

### 1️⃣ Gereksinimler

- **Backend**: .NET 9 SDK ([İndirin](https://dotnet.microsoft.com/download/dotnet/9.0))
- **Frontend**: Node.js 18+ ([İndirin](https://nodejs.org/))
- **Database**: Docker Desktop ([İndirin](https://www.docker.com/products/docker-desktop))
- **Mobile**: Flutter SDK 3.x ([İndirin](https://flutter.dev/docs/get-started/install))

### 2️⃣ Repository'yi Klonlayın

```bash
git clone https://github.com/ahmetozer06/IoTendra.git
cd IoTendra
```

### 3️⃣ MongoDB + MQTT Broker'ı Başlatın

```bash
docker-compose up -d
```

Bu komut şunları başlatır:
- **MongoDB**: `localhost:27017` (sensor data için)
- **Mosquitto MQTT Broker**: `localhost:1883` (IoT cihazlar için)

### 4️⃣ Backend'i Çalıştırın

```bash
cd src/IoTendra.Api
dotnet restore
dotnet run
```

Backend şu adreslerde çalışacak:
- **API**: http://localhost:5083
- **Swagger**: http://localhost:5083/swagger
- **Health Check**: http://localhost:5083/health

### 5️⃣ Frontend'i Çalıştırın

```bash
cd frontend
npm install
npm start
```

Frontend: http://localhost:4200

### 6️⃣ (Opsiyonel) Mobile App

```bash
cd IoTendra-Mobile
flutter pub get
flutter run
```

---

## 📖 Kullanım

### 🔐 Giriş Bilgileri (Seed Data)

| Kullanıcı | Şifre | Rol |
|-----------|-------|-----|
| `admin` | `123456` | Admin |

### 🧪 Test Senaryoları

#### 1. MQTT ile Sensör Verisi Gönder

```bash
# Sıcaklık sensörü
mosquitto_pub -h localhost -p 1883 \
  -t "home/sensors/temperature" \
  -m '{"deviceId": 1, "temperature": 25.5}'

# Su kaçağı uyarısı
mosquitto_pub -h localhost -p 1883 \
  -t "home/sensors/waterleak" \
  -m '{"deviceId": 3, "waterDetected": true}'

# Perde kontrolü
mosquitto_pub -h localhost -p 1883 \
  -t "home/sensors/curtain" \
  -m '{"deviceId": 4, "state": "open"}'
```

#### 2. REST API Kullanımı

```bash
# Login
curl -X POST http://localhost:5083/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'

# Cihazları Listele (Token ile)
curl -X GET http://localhost:5083/api/devices \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Sensör Verilerini Al
curl -X GET http://localhost:5083/api/sensors/readings?deviceId=1&hours=24 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### 3. SignalR WebSocket

```javascript
// JavaScript
import * as signalR from '@microsoft/signalr';

const connection = new signalR.HubConnectionBuilder()
  .withUrl('http://localhost:5083/hubs/iot')
  .build();

connection.on('SensorDataReceived', (data) => {
  console.log('Yeni sensör verisi:', data);
});

await connection.start();
```

---

## 🔄 Yapılan Değişiklikler

### 🆕 Son Güncelleme: 04.01.2026

Bu branch, IoTendra projesinin **en güncel ve kararlı** sürümünü içermektedir. Aşağıdaki değişiklikler yapılmıştır:

#### 🎯 Backend Değişiklikleri

| Değişiklik | Detay | Dosya |
|------------|-------|-------|
| **.NET 9 Yükseltmesi** | Tüm projeler .NET 8'den .NET 9'a yükseltildi | `*.csproj` |
| **Yeni Sensör Processor'ları** | `WaterLeakProcessor` ve `CurtainProcessor` eklendi | `Infrastructure/Services/PayloadProcessors/` |
| **DatabaseSeeder Güncellemesi** | 6 fiziksel sensör için seed data eklendi | `DatabaseSeeder.cs` |
| **MQTT Worker Service** | Aktif duruma getirildi (`enabled: true`) | `Program.cs` |
| **SubAccount Entity** | Alt hesap yönetimi için yeni entity | `Domain/Entities/SubAccount.cs` |
| **Role Guard** | Frontend'de rol tabanlı route koruması | `frontend/src/app/guards/role.guard.ts` |

#### 🎨 Frontend Değişiklikleri

| Değişiklik | Detay | Dosya |
|------------|-------|-------|
| **Yeniden Tasarım (30.11.2026)** | Tüm sayfalar tek, sade tasarım sistemine taşındı; eski görünüm ve kullanılmayan bileşenler kaldırıldı | `frontend/src/app/` |
| **Kat Planı Ana Sayfası** | Plan + oda paneli, Admin için düzen düzenleme | `home/` |
| **Tema Sistemi** | Mod, vurgu rengi ve renk körlüğü modu, profilde kaydedilir | `theme/`, `profile/` |
| **UI Kiti** | Ortak bileşenler (tile, switch, sheet, dialog, field…) | `ui/` |
| **Roller** | Üç rol: Admin, Adult, Child | `RemoveHomeOwnerRole` migration |

#### 🐛 Hata Düzeltmeleri

- ✅ Login 401 hatası düzeltildi (password hash algoritması)
- ✅ Duplicate function implementation hataları giderildi
- ✅ MQTT connection timeout sorunu çözüldü
- ✅ SignalR reconnection logic eklendi
- ✅ Angular change detection issues düzeltildi

---

## 🔮 Gelecek Özellikler

### 🚧 Planlanan Özellikler (v2.0)

#### Backend
- [ ] **AI Tahmin Modelleri**: TensorFlow.NET ile sensör verileri üzerinden tahmin
- [ ] **Gelişmiş Otomasyon**: Zamanlayıcı, hava durumu API entegrasyonu
- [ ] **WebRTC Video**: IP kamera entegrasyonu
- [ ] **Multi-Language**: i18n desteği (TR/EN)
- [ ] **Multi-Tenant**: Airbnb ev sahipleri ve otel yöneticileri için birden fazla ev/kuruluş desteği
- [ ] **Cloud Deployment**: Azure/AWS hazırlıkları
- [ ] **Redis Caching**: Performans optimizasyonu

#### Frontend
- [ ] **AR Mode**: Augmented Reality ile sensör overlay
- [ ] **Advanced Charts**: Predictive analytics grafikleri
- [ ] **Theme Builder**: Kullanıcı özel temalar oluşturabilir
- [ ] **Offline PWA**: Progressive Web App desteği

#### Mobile
- [ ] **Wearable Integration**: Apple Watch, WearOS desteği
- [ ] **Geofencing**: Konum bazlı otomasyonlar
- [ ] **Matter Protocol**: Thread ağ desteği

#### Sensörler
- [ ] **Enerji Monitörü** (PZEM-004T)
- [ ] **Gaz Sensörü** (MQ-6)
- [ ] **Ses Sensörü** (Mikrofon)
- [ ] **Kapı Kilidi** (Smart Lock)
- [ ] **Termostat** (Akıllı klima kontrolü)

---

## 🛠️ Teknoloji Stack

### Backend (.NET 9)

| Teknoloji | Versiyon | Kullanım Amacı |
|-----------|----------|----------------|
| ASP.NET Core | 9.0 | Web API |
| Entity Framework Core | 9.0 | SQLite ORM |
| MongoDB.Driver | 2.28.0 | Time-Series Data |
| MediatR | 12.4.1 | CQRS Pattern |
| FluentValidation | 11.10.0 | Input Validation |
| Serilog | 8.0.3 | Structured Logging |
| MQTTnet | 4.3.7 | MQTT Client |
| SignalR | 9.0 | WebSocket |
| Swashbuckle | 6.8.1 | Swagger UI |
| xUnit | 2.9.2 | Unit Testing |

### Frontend (Angular 19)

| Teknoloji | Versiyon | Kullanım Amacı |
|-----------|----------|----------------|
| Angular | 19.2 | SPA Framework |
| Chart.js | 4.5 | Charts |
| RxJS | 7.8.0 | Reactive Programming |
| TypeScript | 5.6 | Type Safety |

### Mobile (Flutter)

| Paket | Versiyon | Kullanım Amacı |
|-------|----------|----------------|
| flutter_riverpod | 2.4.9 | State Management |
| mqtt_client | 10.2.0 | MQTT |
| fl_chart | 0.68.0 | Charts |
| firebase_messaging | 14.7.9 | Push Notifications |

### DevOps

- **Docker**: MongoDB + Mosquitto
- **Git**: Version Control
- **GitHub Actions**: CI/CD (planned)

---

## 📂 Proje Yapısı

```
IoTendra-SonRevize/
├── src/                                    # Backend (C#)
│   ├── IoTendra.Api/                       # 🌐 Web API Katmanı
│   │   ├── Controllers/                    # REST endpoints
│   │   ├── Hubs/                          # SignalR hubs
│   │   ├── Middleware/                    # Global error handler
│   │   └── Program.cs                     # Entry point
│   ├── IoTendra.Application/               # 💼 Business Logic
│   │   ├── Commands/                      # CQRS commands
│   │   ├── Queries/                       # CQRS queries
│   │   ├── Validators/                    # FluentValidation
│   │   └── Services/                      # Application services
│   ├── IoTendra.Domain/                    # 🏛️ Domain Layer
│   │   ├── Entities/                      # Core entities
│   │   ├── Enums/                         # Enumerations
│   │   └── Events/                        # Domain events
│   └── IoTendra.Infrastructure/            # 🔧 Infrastructure
│       ├── Persistence/                   
│       │   ├── ApplicationDbContext.cs   # SQLite DbContext
│       │   ├── MongoDbContext.cs         # MongoDB context
│       │   └── DatabaseSeeder.cs         # Seed data
│       └── Services/
│           ├── MqttWorkerService.cs      # Background MQTT listener
│           ├── PayloadProcessors/        # 9 sensor processors
│           │   ├── TemperatureProcessor.cs
│           │   ├── MotionProcessor.cs
│           │   ├── WaterLeakProcessor.cs
│           │   ├── CurtainProcessor.cs
│           │   ├── LightProcessor.cs
│           │   ├── CO2Processor.cs
│           │   ├── DoorProcessor.cs
│           │   ├── SmokeProcessor.cs
│           │   └── HumidityProcessor.cs
│           └── EmailService.cs
├── frontend/                               # 🖥️ Angular Frontend
│   ├── src/app/
│   │   ├── home/                          # Kat planı + oda paneli
│   │   ├── ui/ theme/ shell/              # UI kiti, tema, üst bar/sekme çubuğu
│   │   ├── guards/                        # Route guards (role-based)
│   │   ├── services/                      # HTTP, SignalR, Auth
│   │   └── models/                        # DTOs
│   └── package.json
├── tests/                                  # 🧪 Unit Tests
│   └── IoTendra.Tests/
├── mosquitto/                              # 🦟 MQTT Broker Config
│   ├── config/
│   └── data/
├── docker-compose.yml                      # 🐳 MongoDB + Mosquitto
├── README.md                               # 📖 Bu dosya
├── SETUP.md                                # 🛠️ Kurulum rehberi
└── docs/                                   # 📚 Rol sistemi, kurallar, sensör sağlığı, rapor
```

---

## 🎓 Akademik Katkılar

Bu proje, aşağıdaki kavramları uygulayarak **bitirme projesi** standartlarını karşılamaktadır:

### SOLID Prensipleri
- **S**ingle Responsibility: Her sınıf tek bir sorumluluk (örn. `TemperatureProcessor`)
- **O**pen/Closed: Yeni sensör eklemek için mevcut kodu değiştirmeden extension (Strategy Pattern)
- **L**iskov Substitution: `IPayloadProcessor` implementasyonları birbirinin yerine kullanılabilir
- **I**nterface Segregation: `IRepository`, `ISensorReadingRepository` gibi spesifik interface'ler
- **D**ependency Inversion: Bağımlılıklar abstraction'lara (interface'ler) yapılır

### Design Patterns
- ✅ **Repository Pattern**: Veri erişim soyutlaması
- ✅ **CQRS**: Command (write) ve Query (read) ayrımı
- ✅ **Strategy Pattern**: PayloadProcessor'lar
- ✅ **Observer Pattern**: SignalR event-driven mimari
- ✅ **Dependency Injection**: .NET Core DI container
- ✅ **Unit of Work**: DbContext ile transaction yönetimi

---

## 🤝 Katkıda Bulunma

Katkılarınızı bekliyoruz! Lütfen şu adımları izleyin:

1. **Fork** yapın
2. Feature branch oluşturun (`git checkout -b feature/AmazingFeature`)
3. Commit edin (`git commit -m 'Add some AmazingFeature'`)
4. Push edin (`git push origin feature/AmazingFeature`)
5. **Pull Request** açın

### 📝 Code Style
- **C#**: Microsoft Coding Conventions
- **TypeScript**: Angular Style Guide
- **Dart**: Effective Dart

---

## 📧 İletişim

**Proje Sahibi**: Ahmet Özer  
**E-posta**: ahmetozer06@iotendra.com  
**GitHub**: [@ahmetozer06](https://github.com/ahmetozer06)

---

## 📄 Lisans

Bu proje **MIT License** altında lisanslanmıştır. Detaylar için [LICENSE](LICENSE) dosyasına bakın.

---

## 🙏 Teşekkürler

- **MongoDB** - Time-Series Database için
- **Eclipse Mosquitto** - MQTT Broker için
- **Angular Team** - Awesome framework için
- **Flutter Team** - Cross-platform mobile framework için

---

<div align="center">

**⭐ Bu projeyi beğendiyseniz yıldız vermeyi unutmayın!**

Made with  by [Ahmet Özer](https://github.com/ahmetozer06)

</div>
