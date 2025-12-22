# IoTendra - Smart Home IoT Platform

<<<<<<< HEAD
MQTT tabanlı, gerçek zamanlı sensör takip sistemi. .NET 8 Backend + Angular Frontend + Flutter Mobile.

## 🏗️ Mimari
- **Backend**: .NET 8 Web API (Port: 5083)
- **Frontend**: Angular 18 (Port: 4201) - 3D Smart Home Visualization
- **Mobile**: Flutter (iOS & Android)
- **Database**: SQLite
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
=======
MQTT tabanlı, gerçek zamanlı sensör takip sistemi. .NET 8 Backend + Angular Frontend.

## 🏗️ Mimari
- **Backend**: .NET 8 Web API (Port: 5083)
- **Frontend**: Angular 18 (Port: 4201)
- **Database**: SQLite
- **Real-time**: SignalR
- **IoT Protocol**: MQTT
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5

## 🚀 Kurulum

### 1. Gereksinimler
- .NET 8 SDK
- Node.js 18+
- Docker Desktop
<<<<<<< HEAD
- Flutter SDK (mobil uygulama için)
=======
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5

### 2. MQTT Broker Başlat
```bash
docker-compose up -d
```

### 3. Backend Başlat
```bash
cd src/IoTendra.Api
dotnet ef database update --project ../IoTendra.Infrastructure
dotnet run
```

### 4. Frontend Başlat
```bash
cd frontend
npm install
npm start
```

<<<<<<< HEAD
### 5. Mobile App (Opsiyonel)
Bakınız: [IoTendra-Mobile/README.md](../IoTendra-Mobile/README.md)

=======
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
## 📡 Erişim Adresleri
- **Frontend**: http://localhost:4201
- **Backend API**: http://localhost:5083
- **Swagger**: http://localhost:5083/swagger
- **SignalR Hub**: http://localhost:5083/hubs/iot
<<<<<<< HEAD
- **Health Check**: http://localhost:5083/health

## 🧪 Test

### MQTT Mesajı Gönder
=======

## 🧪 Test
MQTT mesajı gönder:
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
```bash
mosquitto_pub -h localhost -p 1883 -u admin -P 123456 -t "home/sensors/telemetry" -m '{"deviceName": "test-cihaz", "temperature": 25.5, "humidity": 60}'
```

<<<<<<< HEAD
### API Test (JWT)
```bash
# Login
curl -X POST http://localhost:5083/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Get Sensors (with token)
curl -X GET http://localhost:5083/api/sensors \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## 🔧 Yapılandırma

### MQTT Ayarları
=======
## 🔧 MQTT Ayarları
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
- **Host**: localhost
- **Port**: 1883
- **Username**: admin
- **Password**: 123456
- **Topic**: home/sensors/telemetry

<<<<<<< HEAD
### JWT Ayarları
`appsettings.json` içinde:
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
- [Windows Flutter Kurulumu](../IoTendra-Mobile/WINDOWS_SETUP.md)

## 🏗️ Proje Yapısı

```
IoTendra/
├── src/
│   ├── IoTendra.Api/              # Web API
│   ├── IoTendra.Application/      # Business Logic
│   ├── IoTendra.Domain/           # Entities
│   └── IoTendra.Infrastructure/   # Data & Services
├── frontend/                      # Angular App
├── tests/                         # Unit Tests
├── mosquitto/                     # MQTT Config
└── docker-compose.yml

IoTendra-Mobile/                   # Flutter App (ayrı dizin)
├── lib/
│   ├── screens/
│   ├── services/
│   ├── models/
│   └── widgets/
└── pubspec.yaml
```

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
- ✅ Entity Framework Core
- ✅ MediatR
- ✅ FluentValidation
- ✅ Serilog
- ✅ xUnit

## 🌐 Remote Access (Raspberry Pi)

### Option 1: AWS IoT Core (Recommended)
- Enterprise-grade cloud MQTT
- Secure X.509 certificates
- Global access

### Option 2: Tailscale VPN
- Zero-config VPN
- Free for personal use
- Secure peer-to-peer

### Option 3: ngrok (Quick Testing)
```bash
ngrok http 5083
```

## 🤝 Contributing

Bu proje bir mezuniyet projesidir.

## 📄 License

MIT License
=======

---

### Adım 3: GitHub'a Yükleme (Push)

Şimdi terminalde şu komutları sırasıyla çalıştırarak projeyi GitHub'a gönderelim.

1.  **Git'i Başlat:**
    ```bash
    git init
    ```
    *(Eğer zaten git varsa sorun yok)*

2.  **Dosyaları Ekle:**
    ```bash
    git add .
    ```

3.  **Kaydet (Commit):**
    ```bash
    git commit -m "Backend tamamlandı: MQTT, SignalR, Rule Engine ve SQLite altyapısı hazır."
    ```

4.  **GitHub Deponu Bağla:**
    *(GitHub'da yeni bir boş repository açtığını varsayıyorum. Açmadıysan GitHub.com'dan "New Repository" diyip aç)*
    ```bash
    git branch -M main
    git remote add origin https://github.com/KULLANICI_ADIN/PROJE_ADIN.git
    ```
    *(Buradaki URL'yi kendi repo adresinle değiştir)*

5.  **Gönder:**
    ```bash
    git push -u origin main
    ```
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
