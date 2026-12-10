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

### 2. Start MongoDB & MQTT Broker
Create the broker's password file first (it is not in git). Use the same password as `Mqtt__Password`:
```bash
docker run --rm -v "$PWD/mosquitto/config:/c" eclipse-mosquitto:2.0 mosquitto_passwd -b -c /c/pwfile admin YOUR_PASSWORD
```
```bash
docker-compose up -d
```
This starts:
- **MongoDB** on port 27017 (sensor data storage)
- **Mosquitto MQTT** on port 1883 (IoT messaging)

### 3. Initialize Database & Run Backend
```bash
cd src/IoTendra.Api
dotnet restore
dotnet run
```

**The databases will be created automatically:**
- SQLite: `IoTendra_Local.db` (users, devices, rules)
- MongoDB: `IoTendra` database (sensor readings, audit logs)

**Upgrading an existing `IoTendra_Local.db` (made before multi-tenancy was removed, or before a later schema change such as the room plan layout)?**
Startup uses `EnsureCreated`, which never changes an existing DB. Stop the API, back up the `.db` file (plus any `-wal`/`-shm` files next to it), then run once from the repo root (PowerShell):
```powershell
$env:DOTNET_ROLL_FORWARD = 'Major'   # only needed if the ASP.NET Core 8 runtime is not installed
dotnet ef database update --project src/IoTendra.Infrastructure --startup-project src/IoTendra.Api --connection "Data Source=$PWD\src\IoTendra.Api\IoTendra_Local.db"
```
Pass the full path: a relative `Data Source` resolves from where you run the command, which can silently create a new empty DB.
This applies all pending migrations. For an old DB that includes dropping `Tenants`/`RoleTemplates` and the `TenantId` columns, and later ones move any HomeOwner user to Admin (`RemoveHomeOwnerRole`) and add the room plan layout columns (`AddRoomPlanLayout`). Users, devices and rooms are kept. It is one-way.
Before running it on an old multi-tenant DB, make sure usernames are unique across all old tenants: `RemoveMultiTenancy` makes `UserName` unique across the whole DB, so duplicates make the migration fail.

### 4. Run Frontend
```bash
cd frontend
npm install
npm start          # ng serve on http://localhost:4200
```
Tests and build: `npm test` (plan and theme logic, `node --test`) and `npx ng build`.

**Email (activation codes and alerts).** No email password is stored in the project. Without one, new users cannot receive their activation code. Before starting the API, set it in the same terminal (the API does not read `.env` files):
```powershell
$env:Email__FromPassword = Read-Host 'Gmail app password'
```
Use the app password of the account in `Email:FromEmail`. Never put it in `appsettings*.json`.

Local secrets: copy nothing from git. Create `src/IoTendra.Api/appsettings.Development.local.json` (git-ignored) with `{ "Jwt": { "Key": "<at least 32 random characters>" }, "Mqtt": { "Password": "<broker admin password>" } }`.

A new home starts empty: add rooms, then devices under Settings > Devices. To load the 3D-model demo home (for a presentation), set `"DemoData": true` in `appsettings.json`, or `$env:DemoData = 'true'` before starting the API.

Scene times use the home's time zone: `HomeTimeZone` in `appsettings.json` (empty means the server's own zone).

Backend tests: `dotnet test` from the repo root. With only the ASP.NET 11 runtime installed, set `$env:DOTNET_ROLL_FORWARD = 'Major'` first.

## What Happens on First Run?

1. ✅ SQLite database file `IoTendra_Local.db` is created automatically
2. ✅ MongoDB collections are created with proper indexes
3. ✅ WAL mode is enabled for SQLite performance
4. ✅ Default admin user is seeded (username: `admin`, password: `123456`)
5. ✅ Health check rules are seeded

## Verify Setup

- Backend: http://localhost:5083/swagger
- Frontend: http://localhost:4200
- Health: http://localhost:5083/health

## Test MQTT

```bash
mosquitto_pub -h localhost -p 1883 -u admin -P 123456 \
  -t "home/sensors/telemetry" \
  -m '{"deviceName": "test-sensor", "temperature": 25.5, "humidity": 60}'
```

## Database Configuration

### MongoDB (High-Frequency Data)
In `appsettings.json`:
```json
{
  "MongoDB": {
    "ConnectionString": "mongodb://localhost:27017",
    "DatabaseName": "IoTendra"
  }
}
```

### SQLite (Reference Data)
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=IoTendra_Local.db"
  }
}
```

## Troubleshooting

**MongoDB not connecting?**
- Verify Docker is running: `docker ps`
- Check MongoDB logs: `docker logs mongodb`
- Ensure port 27017 is available

**SQLite database not created?**
- Check logs in `logs/` folder
- Ensure .NET 8 SDK is installed: `dotnet --version`

**MQTT not connecting?**
- Verify Docker is running: `docker ps`
- Check MQTT broker: `docker logs mqtt_broker`

**Frontend errors?**
- Clear node_modules: `rm -rf node_modules && npm install`
- Check Node version: `node --version` (should be 18+)

## Behind a reverse proxy

If the API sits behind a proxy (nginx, Caddy, a tunnel), list the proxy's address so the login limit and lockout count the real caller:
`Proxy__KnownAddresses__0=10.0.0.2` (an environment variable) or `"Proxy": { "KnownAddresses": ["10.0.0.2"] }` in the settings. Without it every
caller looks like the proxy. The API also needs `Mqtt__Password` (the broker's admin password) and does not start without it.
