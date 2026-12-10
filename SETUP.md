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
Create the broker's password file first (it is not in git). It needs two users: `admin` for the API (same password as `Mqtt:Password` below) and `board` for the Arduinos. What each may do is set in `mosquitto/config/acl`.
```bash
docker run --rm -v "$PWD/mosquitto/config:/c" eclipse-mosquitto:2.0 mosquitto_passwd -b -c /c/pwfile admin ADMIN_PASSWORD
```
```bash
docker run --rm -v "$PWD/mosquitto/config:/c" eclipse-mosquitto:2.0 mosquitto_passwd -b /c/pwfile board BOARD_PASSWORD
```
Also save the board password alone in `mosquitto/config/board-password.txt` (git-ignored); the tools read it from there.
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

**Have an `IoTendra_Local.db` from an older copy of this project?** Delete it (with any `-wal`/`-shm` files next to it) before starting. The migrations were replaced by one fresh `Initial` migration, so an old file cannot be upgraded and its data is not kept. From now on the API applies new migrations itself at startup.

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
5. ✅ Each sensor you add gets a health-check rule

## Verify Setup

- Backend: http://localhost:5083/swagger
- Frontend: http://localhost:4200
- Health: http://localhost:5083/health

## Test MQTT

Boards sign in as `board`. They may publish readings and states, and read commands. Add a sensor named `test-sensor` under Settings > Devices first, then:

```bash
mosquitto_pub -h localhost -p 1883 -u board -P BOARD_PASSWORD \
  -t "home/sensors/data" \
  -m '{"DeviceName": "test-sensor", "temperature": 25.5, "humidity": 60}'
```

### Pretend house and end-to-end check
Both need the API running, the broker, `mosquitto/config/board-password.txt` and the local secrets file.
- `python tools/simulate-home.py` (needs `pip install paho-mqtt`): makes five rooms with sensors and switches and keeps sending readings. `--alarms` adds smoke and leak alarms (real email or SMS if set up). `--cleanup` removes only what it made.
- `powershell -File tools/e2e-mock-sensors.ps1` (needs Docker): checks every sensor key, alarms, commands and the broker rules, then deletes its test data.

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
