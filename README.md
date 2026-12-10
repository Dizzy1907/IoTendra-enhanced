**English** | [Türkçe](README.tr.md)

# 🏠 IoTendra - Smart Home IoT Platform

**IoTendra** is a modern **smart home management platform** with real-time sensor monitoring over MQTT, an automation engine, and room control on a floor plan.

> **Project status**: ✅ In active development | 🎓 Graduation project | 📱 Multi-platform (Web + Mobile)

---

## 📑 Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Features](#-features)
- [Supported Sensors](#-supported-sensors)
- [Installation](#-installation)
- [Usage](#-usage)
- [Changes Made](#-changes-made)
- [Future Features](#-future-features)
- [Technology Stack](#-technology-stack)
- [Project Structure](#-project-structure)
- [Contributing](#-contributing)

---

## 🎯 Overview

IoTendra is an **enterprise-grade** IoT platform designed for modern smart home systems. It collects data from physical sensors, analyses it in real time, runs automation rules, and gives users simple control through the home's **floor plan**.

### ✨ What Can You Do?

- 🌡️ **Real-time sensor monitoring**: temperature, humidity, motion, door, light, CO2, water leak and curtain state
- 🤖 **Automation rules**: rules such as "if the temperature is above 25°C, turn on the air conditioner"
- 🏠 **Floor plan home page**: rooms are laid out on a plan; clicking a room opens its lights, windows (left/right), curtains, doors and sensors in a side panel. An Admin can move and resize the plan with "Edit layout" (also by keyboard)
- 🎨 **Themes**: Light / Dark / System mode, with Amber, Sage, Sky and Rose accent colours; saved per user
- 👁️ **Colour blindness mode**: states are shown with an icon, pattern and word as well as colour
- 🎙️ **Voice commands**: voice navigation with words such as "Mutfak" (kitchen), "Salon" (hall) and "Ayarlar" (settings); speech recognition is set to Turkish
- 📱 **Multiple platforms**: Angular web app + Flutter mobile app (iOS and Android)
- 👥 **Role-based access (RBAC)**: Admin, Adult and Child roles; a Child sees only the rooms they are allowed to
- 🔔 **Real-time notifications**: instant alerts and state changes through SignalR

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      FRONTEND LAYER                          │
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
│                  BACKEND LAYER (.NET 8)                      │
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
│  ├── Payload Processors (10 sensor types)                    │
│  ├── MongoDB Repository (Time-Series)                        │
│  ├── SQLite Repository (EF Core)                             │
│  └── Email Service, Audit Logger                            │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ MQTT Messages
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                        IoT LAYER                             │
├─────────────────────────────────────────────────────────────┤
│  Mosquitto MQTT Broker (Port 1883)                           │
│  ↓                                                            │
│  Physical sensors (ESP32, Arduino, etc.)                     │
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
│                      DATABASE LAYER                          │
├────────────────────┬────────────────────────────────────────┤
│  MongoDB           │  SQLite (EF Core)                       │
│  - SensorReading   │  - User, Role, Permission              │
│  - AuditLog        │  - Device, SubAccount (Room)            │
│  (Time-Series)     │  - AutomationRule, Scene               │
└────────────────────┴────────────────────────────────────────┘
```

### 🎨 Architecture Principles

- ✅ **Clean Architecture** (Domain-Centric)
- ✅ **SOLID Principles**
- ✅ **CQRS** (Command Query Responsibility Segregation)
- ✅ **Repository Pattern**
- ✅ **Dependency Injection**
- ✅ **Strategy Pattern** (Payload Processors)
- ✅ **Observer Pattern** (SignalR)

---

## ✨ Features

### 🎛️ Backend Features

| Feature | Description | Status |
|---------|-------------|--------|
| **MQTT integration** | Collects data from physical sensors | ✅ |
| **SignalR Hub** | Real-time notifications and state updates | ✅ |
| **Automation engine** | Conditional rules (If-Then-Else) | ✅ |
| **RBAC** | Role-based access control (Admin, Adult, Child) | ✅ |
| **JWT Auth** | Secure authentication | ✅ |
| **Hybrid Database** | MongoDB (sensor data) + SQLite (reference data) | ✅ |
| **Health Checks** | System health at the `/health` endpoint | ✅ |
| **Swagger UI** | Automatic API documentation | ✅ |
| **Email Notifications** | Email alerts for critical events | ✅ |
| **Audit Logging** | Record of all actions (MongoDB) | ✅ |
| **Serilog** | Structured logging | ✅ |

### 🖥️ Frontend Features

| Feature | Description | Status |
|---------|-------------|--------|
| **Floor plan** | Rooms on a plan, with a room panel (side panel / bottom sheet on phones) | ✅ |
| **Layout editing** | Admin: drag, resize, snap to grid, no overlapping; arrow keys / Shift+arrow | ✅ |
| **Themes** | Light / Dark / System; Amber, Sage, Sky and Rose accents | ✅ |
| **Colour blindness mode** | States are also shown with an icon, pattern and word | ✅ |
| **Voice commands** | Navigation with the Web Speech API | ✅ |
| **Scenes** | Scene list, creation and editing | ✅ |
| **Rules and activity** | Automation rules and the action log (Admin) | ✅ |
| **Settings** | Devices, rooms, users and roles (Admin) | ✅ |
| **Responsive and accessible** | Works down to 375 px, usable by keyboard, WCAG AA contrast | ✅ |

### 📱 Mobile App Features (Flutter)

- ✅ iOS and Android support
- ✅ Real-time sensor charts (fl_chart)
- ✅ MQTT connection (mqtt_client)
- ✅ Push notifications (firebase_messaging)
- ✅ Offline mode (local cache)

---

## 🔌 Supported Sensors

IoTendra supports **10 sensor types**. Each has its own `PayloadProcessor`. Boards publish to `home/sensors/data` (or any topic under `home/sensors/`). A message must include the device name (`DeviceName`) and may carry more than one value. Keys are not case-sensitive.

| # | Sensor | Processor | Key and example | Notes |
|---|--------|-----------|-----------------|-------|
| 1 | 🌡️ Temperature | `TemperatureProcessor` | `"temperature": 23.5` | DHT22, DS18B20 |
| 2 | 💧 Humidity | `HumidityProcessor` | `"humidity": 65` | DHT22 |
| 3 | 🚶 Motion | `MotionProcessor` | `"motion": true` | PIR |
| 4 | 💨 Smoke | `SmokeProcessor` | `"Smoke": true` | MQ-2, always raises an alarm |
| 5 | 🚰 Water leak | `WaterLeakProcessor` | `"WaterLeak": true` | Always raises an alarm |
| 6 | 💡 Light | `LightProcessor` | `"lightAnalog": 420` | LDR |
| 7 | 🌫️ CO2 | `CO2Processor` | `"CO2": 450` | MQ-135 |
| 8 | 🚪 Door | `DoorProcessor` | `"Door": true` | Reed switch |
| 9 | 🪟 Curtain | `CurtainProcessor` | `"Curtain": 40` or `"open"` / `"closed"` | Position in percent |
| 10 | 📏 Distance | `DistanceProcessor` | `"distance": 120.5` | cm, negative values are ignored |

### 📦 Physical Hardware Integration

Sensors send data to the MQTT broker (Mosquitto) through **ESP32/Arduino** boards. Boards connect as the `board` user. Full example code: [arduino/](arduino/README.md).

```cpp
mqtt.connect("esp32-livingroom", "board", BOARD_PASSWORD);
String payload = "{\"DeviceName\": \"Living Room Temp\", \"temperature\": " + String(dht.readTemperature()) + "}";
mqtt.publish("home/sensors/data", payload.c_str());
```

---

## 🚀 Installation

### 1️⃣ Requirements

- **Backend**: .NET 8 SDK ([Download](https://dotnet.microsoft.com/download/dotnet/8.0))
- **Frontend**: Node.js 18+ ([Download](https://nodejs.org/))
- **Database**: Docker Desktop ([Download](https://www.docker.com/products/docker-desktop))
- **Mobile**: Flutter SDK 3.x ([Download](https://flutter.dev/docs/get-started/install))

### 2️⃣ Clone the Repository

```bash
git clone https://github.com/ahmetozer06/IoTendra.git
cd IoTendra
```

### 3️⃣ Start MongoDB and the MQTT Broker

```bash
# First create the broker's password file: SETUP.md, step 2
docker-compose up -d
```

This starts:
- **MongoDB**: `localhost:27017` (for sensor data)
- **Mosquitto MQTT Broker**: `localhost:1883` (for IoT devices)

### 4️⃣ Run the Backend

```bash
cd src/IoTendra.Api
dotnet restore
dotnet run
```

The backend runs at:
- **API**: http://localhost:5083
- **Swagger**: http://localhost:5083/swagger
- **Health Check**: http://localhost:5083/health

### 5️⃣ Run the Frontend

```bash
cd frontend
npm install
npm start
```

Frontend: http://localhost:4200

### 6️⃣ (Optional) Mobile App

```bash
cd IoTendra-Mobile
flutter pub get
flutter run
```

---

## 📖 Usage

### 🔐 Login Details (Seed Data)

| User | Password | Role |
|------|----------|------|
| `admin` | `123456` | Admin |

### 🧪 Test Scenarios

#### 1. Send Sensor Data over MQTT

For the pretend house and the end-to-end test tools, see [SETUP.md](SETUP.md#test-mqtt).

```bash
# First add a sensor with the same name under Settings > Devices
mosquitto_pub -h localhost -p 1883 -u board -P BOARD_PASSWORD \
  -t "home/sensors/data" \
  -m '{"DeviceName": "Living Room Temp", "temperature": 25.5}'

# Water leak alarm
mosquitto_pub -h localhost -p 1883 -u board -P BOARD_PASSWORD \
  -t "home/sensors/data" \
  -m '{"DeviceName": "Bathroom Leak", "WaterLeak": true}'
```

#### 2. Using the REST API

```bash
# Login
curl -X POST http://localhost:5083/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'

# List devices (with the token)
curl -X GET http://localhost:5083/api/devices \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get sensor data
curl -X GET "http://localhost:5083/api/readings/device/Living%20Room%20Temp?hours=24" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### 3. SignalR WebSocket

```javascript
// JavaScript
import * as signalR from '@microsoft/signalr';

const connection = new signalR.HubConnectionBuilder()
  .withUrl('http://localhost:5083/hubs/iot', { accessTokenFactory: () => token }) // the JWT from login
  .build();

connection.on('ReceiveAlarm', (data) => {
  console.log('New alarm:', data.ruleName, data.message);
});

await connection.start();
```

---

## 🔄 Changes Made

### 🆕 Last Update: 04.01.2026

This branch holds the **latest and stable** version of the IoTendra project. The following changes were made:

#### 🎯 Backend Changes

| Change | Detail | File |
|--------|--------|------|
| **New sensor processors** | Added `WaterLeakProcessor` and `CurtainProcessor` | `Infrastructure/Services/PayloadProcessors/` |
| **DatabaseSeeder update** | Added seed data for 6 physical sensors | `DatabaseSeeder.cs` |
| **MQTT Worker Service** | Switched on (`enabled: true`) | `Program.cs` |
| **SubAccount entity** | New entity for sub-account management | `Domain/Entities/SubAccount.cs` |
| **Role Guard** | Role-based route protection in the frontend | `frontend/src/app/guards/role.guard.ts` |

#### 🎨 Frontend Changes

| Change | Detail | File |
|--------|--------|------|
| **Redesign (30.11.2026)** | All pages moved to one simple design system; the old look and unused components were removed | `frontend/src/app/` |
| **Floor plan home page** | Plan + room panel, layout editing for Admins | `home/` |
| **Theme system** | Mode, accent colour and colour blindness mode, saved in the profile | `theme/`, `profile/` |
| **UI kit** | Shared components (tile, switch, sheet, dialog, field…) | `ui/` |
| **Roles** | Three roles: Admin, Adult, Child | `RemoveHomeOwnerRole` migration |

#### 🐛 Bug Fixes

- ✅ Fixed the login 401 error (password hash algorithm)
- ✅ Removed duplicate function implementation errors
- ✅ Solved the MQTT connection timeout problem
- ✅ Added SignalR reconnection logic
- ✅ Fixed Angular change detection issues

---

## 🔮 Future Features

### 🚧 Planned Features (v2.0)

#### Backend
- [ ] **AI prediction models**: predictions from sensor data with TensorFlow.NET
- [ ] **Advanced automation**: timers, weather API integration
- [ ] **WebRTC video**: IP camera integration
- [ ] **Multi-language**: i18n support (TR/EN)
- [ ] **Multi-tenant**: support for several homes/organisations, for Airbnb hosts and hotel managers
- [ ] **Cloud deployment**: Azure/AWS preparation
- [ ] **Redis caching**: performance optimisation

#### Frontend
- [ ] **AR mode**: sensor overlay with augmented reality
- [ ] **Advanced charts**: predictive analytics graphs
- [ ] **Theme builder**: users can create their own themes
- [ ] **Offline PWA**: Progressive Web App support

#### Mobile
- [ ] **Wearable integration**: Apple Watch and WearOS support
- [ ] **Geofencing**: location-based automations
- [ ] **Matter protocol**: Thread network support

#### Sensors
- [ ] **Energy monitor** (PZEM-004T)
- [ ] **Gas sensor** (MQ-6)
- [ ] **Sound sensor** (microphone)
- [ ] **Door lock** (smart lock)
- [ ] **Thermostat** (smart air conditioner control)

---

## 🛠️ Technology Stack

### Backend (.NET 8)

| Technology | Version | Purpose |
|------------|---------|---------|
| ASP.NET Core | 8.0 | Web API |
| Entity Framework Core | 8.0 | SQLite ORM |
| MongoDB.Driver | 2.28.0 | Time-Series Data |
| MediatR | 12.4.1 | CQRS Pattern |
| FluentValidation | 11.10.0 | Input Validation |
| Serilog | 8.0.3 | Structured Logging |
| MQTTnet | 4.3.6 | MQTT Client |
| SignalR | 8.0 | WebSocket |
| Swashbuckle | 6.8.1 | Swagger UI |
| xUnit | 2.5.3 | Unit Testing |

### Frontend (Angular 19)

| Technology | Version | Purpose |
|------------|---------|---------|
| Angular | 19.2 | SPA Framework |
| Chart.js | 4.5 | Charts |
| RxJS | 7.8.0 | Reactive Programming |
| TypeScript | 5.6 | Type Safety |

### Mobile (Flutter)

| Package | Version | Purpose |
|---------|---------|---------|
| flutter_riverpod | 2.4.9 | State Management |
| mqtt_client | 10.2.0 | MQTT |
| fl_chart | 0.68.0 | Charts |
| firebase_messaging | 14.7.9 | Push Notifications |

### DevOps

- **Docker**: MongoDB + Mosquitto
- **Git**: Version Control
- **GitHub Actions**: CI (build and tests)

---

## 📂 Project Structure

```
IoTendra-SonRevize/
├── src/                                    # Backend (C#)
│   ├── IoTendra.Api/                       # 🌐 Web API layer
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
│           ├── PayloadProcessors/        # 10 sensor processors
│           │   ├── TemperatureProcessor.cs
│           │   ├── MotionProcessor.cs
│           │   ├── WaterLeakProcessor.cs
│           │   ├── CurtainProcessor.cs
│           │   ├── LightProcessor.cs
│           │   ├── CO2Processor.cs
│           │   ├── DoorProcessor.cs
│           │   ├── SmokeProcessor.cs
│           │   ├── HumidityProcessor.cs
│           │   └── DistanceProcessor.cs
│           └── EmailService.cs
├── frontend/                               # 🖥️ Angular Frontend
│   ├── src/app/
│   │   ├── home/                          # Floor plan + room panel
│   │   ├── ui/ theme/ shell/              # UI kit, theme, top bar/tab bar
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
├── README.md                               # 📖 This file
├── SETUP.md                                # 🛠️ Setup guide
└── docs/                                   # 📚 Role system, rules, sensor health, report
```

---

## 🎓 Academic Contributions

This project meets **graduation project** standards by applying the following concepts:

### SOLID Principles
- **S**ingle Responsibility: each class has one responsibility (e.g. `TemperatureProcessor`)
- **O**pen/Closed: a new sensor is added by extension, without changing existing code (Strategy Pattern)
- **L**iskov Substitution: `IPayloadProcessor` implementations can replace one another
- **I**nterface Segregation: specific interfaces such as `IRepository` and `ISensorReadingRepository`
- **D**ependency Inversion: dependencies point to abstractions (interfaces)

### Design Patterns
- ✅ **Repository Pattern**: data access abstraction
- ✅ **CQRS**: separate Command (write) and Query (read)
- ✅ **Strategy Pattern**: the PayloadProcessors
- ✅ **Observer Pattern**: event-driven SignalR architecture
- ✅ **Dependency Injection**: .NET Core DI container
- ✅ **Unit of Work**: transaction management with DbContext

---

## 🤝 Contributing

Contributions are welcome. Please follow these steps:

1. **Fork** the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit (`git commit -m 'Add some AmazingFeature'`)
4. Push (`git push origin feature/AmazingFeature`)
5. Open a **Pull Request**

### 📝 Code Style
- **C#**: Microsoft Coding Conventions
- **TypeScript**: Angular Style Guide
- **Dart**: Effective Dart

---

## 📧 Contact

**Project owner**: Ahmet Özer  
**Email**: ahmetozer06@iotendra.com  
**GitHub**: [@ahmetozer06](https://github.com/ahmetozer06)

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

## 🙏 Thanks

- **MongoDB** - for the time-series database
- **Eclipse Mosquitto** - for the MQTT broker
- **Angular Team** - for an awesome framework
- **Flutter Team** - for the cross-platform mobile framework

---

<div align="center">

**⭐ If you like this project, don't forget to give it a star!**

Made with  by [Ahmet Özer](https://github.com/ahmetozer06)

</div>
