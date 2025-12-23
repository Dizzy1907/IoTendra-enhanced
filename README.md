# IoTendra - Smart Home IoT Platform

MQTT tabanlı, gerçek zamanlı sensör takip sistemi. .NET 8 Backend + Angular Frontend + Flutter Mobile.

## 🏗️ Mimari
- **Backend**: .NET 8 Web API (Port: 5083)
- **Frontend**: Angular 18 (Port: 4201) - 3D Smart Home Visualization
- **Mobile**: Flutter (iOS & Android)
- **Database**: 
  - **MongoDB** - High-frequency sensor data (3-second intervals)
  - **SQLite** - Reference data (users, devices, rules)
- **Real-time**: SignalR
- **IoT Protocol**: MQTT
- **Authentication**: JWT
- **Validation**: FluentValidation
- **Logging**: Serilog

## ✨ Özellikler

### Backend
- ✅ MQTT sensör veri toplama
- ✅ SignalR gerçek zamanlı bildirimler
- ✅ Otomasyon kuralları motoru (Rule Engine)
- ✅ Sensör sağlık kontrolü (Health Checks)
- ✅ JWT kimlik doğrulama
- ✅ Global hata yönetimi
- ✅ Swagger API dokümantasyonu
- ✅ Unit testler
- ✅ **Hybrid Database** (MongoDB + SQLite)

### Frontend
- ✅ 3D akıllı ev görselleştirme (Three.js)
- ✅ Gerçek zamanlı sensör paneli
- ✅ Cihaz kontrol arayüzü
- ✅ Otomasyon kuralları yönetimi
- ✅ Responsive tasarım

### Mobile (Flutter)
- ✅ iOS & Android desteği
- ✅ Gerçek zamanlı sensör takibi
- ✅ MQTT bağlantısı
- ✅ Grafikler ve görselleştirme
- ✅ Push bildirimleri

## 🚀 Kurulum

### 1. Gereksinimler
- .NET 8 SDK
- Node.js 18+
- Docker Desktop
- Flutter SDK (mobil uygulama için)

### 2. MongoDB & MQTT Broker Başlat
```bash
docker-compose up -d
```

### 3. Backend Başlat
```bash
cd src/IoTendra.Api
dotnet run
```

### 4. Frontend Başlat
```bash
cd frontend
npm install
npm start
```

### 5. Mobile App (Opsiyonel)
Bakınız: [IoTendra-Mobile/README.md](../IoTendra-Mobile/README.md)

## 📡 Erişim Adresleri
- **Frontend**: http://localhost:4201
- **Backend API**: http://localhost:5083
- **Swagger**: http://localhost:5083/swagger
- **SignalR Hub**: http://localhost:5083/hubs/iot
- **Health Check**: http://localhost:5083/health

## 🧪 Test

### MQTT Mesajı Gönder
```bash
mosquitto_pub -h localhost -p 1883 -u admin -P 123456 -t "home/sensors/telemetry" -m '{"deviceName": "test-cihaz", "temperature": 25.5, "humidity": 60}'
```

### API Test (JWT)
```bash
# Login
curl -X POST http://localhost:5083/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'

# Get Sensors (with token)
curl -X GET http://localhost:5083/api/sensors \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## 🔧 Yapılandırma

### MQTT Ayarları
- **Host**: localhost
- **Port**: 1883
- **Username**: admin
- **Password**: 123456
- **Topic**: home/sensors/telemetry

### MongoDB Ayarları
`appsettings.json` içinde:
```json
{
  "MongoDB": {
    "ConnectionString": "mongodb://localhost:27017",
    "DatabaseName": "IoTendra"
  }
}
```

### JWT Ayarları
```json
{
  "Jwt": {
    "Key": "your-secret-key-min-32-characters",
    "Issuer": "IoTendra",
    "Audience": "IoTendraUsers",
    "ExpiryMinutes": 60
  }
}
```

## 📚 Dokümantasyon

- [Otomasyon Kuralları Örnekleri](RULE_EXAMPLES.md)
- [Sensör Sağlık Kontrolleri](SENSOR_HEALTH_CHECKS.md)
- [Mobile App Kurulumu](../IoTendra-Mobile/README.md)

## 🏗️ Proje Yapısı

```
IoTendra/
├── src/
│   ├── IoTendra.Api/              # Web API
│   ├── IoTendra.Application/      # Business Logic
│   ├── IoTendra.Domain/           # Entities
│   └── IoTendra.Infrastructure/   # Data & Services
│       └── Persistence/
│           └── Mongo/             # MongoDB Repositories
├── frontend/                      # Angular App
├── tests/                         # Unit Tests
├── mosquitto/                     # MQTT Config
└── docker-compose.yml             # MongoDB + MQTT

IoTendra-Mobile/                   # Flutter App (ayrı dizin)
├── lib/
│   ├── screens/
│   ├── services/
│   ├── models/
│   └── widgets/
└── pubspec.yaml
```

## 🗄️ Database Architecture

| Data Type | Database | Reason |
|-----------|----------|--------|
| **SensorReading** | MongoDB Time-Series | High-frequency (3-second intervals), auto-bucketing, 90-day TTL |
| **AuditLog** | MongoDB | Append-only, high-volume logging |
| **Device** | SQLite | Reference data, ACID guarantees needed |
| **User** | SQLite | Authentication, strong consistency |
| **AutomationRule** | SQLite | Complex relationships, transactional |

### MongoDB Time-Series Benefits
- ⚡ **Automatic Bucketing** - Groups data by time intervals for faster queries
- 📦 **Compression** - Up to 90% storage reduction
- 🕐 **TTL Expiry** - Old data auto-deleted after 90 days
- 🔍 **Optimized Queries** - Built-in time-range indexing

## 🎓 Graduation Project Features

### SOLID Principles
- ✅ Single Responsibility (SRP)
- ✅ Open/Closed (OCP)
- ✅ Liskov Substitution (LSP)
- ✅ Interface Segregation (ISP)
- ✅ Dependency Inversion (DIP)

### Design Patterns
- ✅ Repository Pattern
- ✅ CQRS (Command Query Responsibility Segregation)
- ✅ Dependency Injection
- ✅ Strategy Pattern (Payload Processors)
- ✅ Observer Pattern (SignalR)

### Technologies
- ✅ Clean Architecture
- ✅ Entity Framework Core + MongoDB Driver
- ✅ MediatR
- ✅ FluentValidation
- ✅ Serilog
- ✅ xUnit

## 📄 License

MIT License
