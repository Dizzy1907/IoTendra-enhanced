# Setup Guide for Fresh Clone

## Prerequisites
- .NET 8 SDK
- Node.js 18+
- Docker Desktop

## Quick Start

### 1. Clone Repository
```bash
git clone https://github.com/YOUR_USERNAME/IoTendra.git
cd IoTendra
```

### 2. Start MQTT Broker
```bash
docker-compose up -d
```

### 3. Initialize Database & Run Backend
```bash
cd src/IoTendra.Api
dotnet restore
dotnet run
```

**The database will be created automatically with all migrations applied!**

### 4. Run Frontend
```bash
cd frontend
npm install
npm start
```

## What Happens on First Run?

1. ✅ Database file `IoTendra_Local.db` is created automatically
2. ✅ All migrations are applied in order
3. ✅ WAL mode is enabled for better performance
4. ✅ Health check rules are seeded

## Verify Setup

- Backend: http://localhost:5083/swagger
- Frontend: http://localhost:4201
- Health: http://localhost:5083/health

## Test MQTT

```bash
mosquitto_pub -h localhost -p 1883 -u admin -P 123456 \
  -t "home/sensors/telemetry" \
  -m '{"deviceName": "test-sensor", "temperature": 25.5, "humidity": 60}'
```

## Troubleshooting

**Database not created?**
- Check logs in `logs/` folder
- Ensure .NET 8 SDK is installed: `dotnet --version`

**MQTT not connecting?**
- Verify Docker is running: `docker ps`
- Check MQTT broker: `docker logs iotendra-mosquitto`

**Frontend errors?**
- Clear node_modules: `rm -rf node_modules && npm install`
- Check Node version: `node --version` (should be 18+)
