# Setup guide

## You need

- .NET 8 SDK
- Node.js 22 (the version the automated tests use)
- Docker Desktop, running

Commands below are for PowerShell and start from the repository folder.

## 1. Get the code

```powershell
git clone https://github.com/Dizzy1907/IoTendra-enhanced.git
```

```powershell
cd IoTendra-enhanced
```

## 2. Create the broker passwords

The broker has two users: `admin` for the API and `board` for the ESP32 boards. What each may do is set in `mosquitto/config/acl`. Choose two different passwords and run:

```powershell
docker run --rm -v "$PWD/mosquitto/config:/c" eclipse-mosquitto:2.0 mosquitto_passwd -b -c /c/pwfile admin ADMIN_PASSWORD
```

```powershell
docker run --rm -v "$PWD/mosquitto/config:/c" eclipse-mosquitto:2.0 mosquitto_passwd -b /c/pwfile board BOARD_PASSWORD
```

Save the board password alone in `mosquitto/config/board-password.txt`. The test tools read it from there. Neither file is stored in git.

## 3. Create the API secrets file

Create `src/IoTendra.Api/appsettings.Development.local.json` (not stored in git):

```json
{
  "Jwt": { "Key": "at least 32 random characters" },
  "Mqtt": { "Password": "ADMIN_PASSWORD" }
}
```

The API does not start without these two. It does not read `.env` files.

## 4. Start the broker and the database

```powershell
docker-compose up -d
```

This starts Mosquitto on port 1883 and MongoDB on port 27017 (this computer only).

## 5. Run the API

```powershell
dotnet run --project src/IoTendra.Api
```

- API: http://localhost:5083
- API explorer: http://localhost:5083/swagger
- Health check: http://localhost:5083/health

The SQLite database `IoTendra_Local.db` is created on first start, and later changes to it are applied automatically. If you have a database file from an older copy of the project, delete it (with any `-wal` and `-shm` files): it cannot be upgraded.

## 6. Run the web app

In a second terminal:

```powershell
cd frontend
```

```powershell
npm install
```

```powershell
npm start
```

Open http://localhost:4200 and sign in as `admin` with the password `123456`.

**Change this password straight away**, under Profile in the account menu. Anyone who knows the default can sign in until you do. The pretend house and end-to-end check below then need your password in the `IOTENDRA_ADMIN_PASSWORD` environment variable.

A new home is empty. Add rooms, then devices under **Settings > Devices**.

## Optional settings

Set these in the secrets file, or as environment variables with `__` in place of `:` (for example `Email__FromPassword`).

| Setting | What it does |
|---|---|
| `Email:FromEmail`, `Email:FromPassword` | Sends activation codes and alerts. Use a Gmail app password. **Without it, new users cannot activate their account.** |
| `Email:SupportRecipient` | Where the Support page sends messages |
| `Twilio:AccountSid`, `Twilio:AuthToken`, `Twilio:FromNumber` | Text message alerts |
| `WebPush:PublicKey`, `WebPush:PrivateKey`, `WebPush:Subject` | Browser push notifications |
| `HomeTimeZone` | Time zone for timed scenes (default `Europe/Istanbul`; empty means the server's own) |
| `DemoData` | `true` fills an empty home with demo rooms and devices |
| `Mqtt:Host`, `Mqtt:Port`, `Mqtt:ReplyTimeoutSeconds` | Broker address, and how long to wait for a board to answer |
| `CORS:AllowedOrigins` | Web addresses allowed to call the API in production |
| `Proxy:KnownAddresses` | Your reverse proxy's addresses, so the sign-in limit counts the real caller |

## Test it

Backend tests, from the repository folder:

```powershell
dotnet test IoTendra.sln
```

If you only have a newer .NET runtime than 8, run `$env:DOTNET_ROLL_FORWARD = 'Major'` first.

Web app tests and build, from `frontend`:

```powershell
npm test
```

```powershell
npx ng build
```

With the broker and API running:

- **Pretend house:** `python tools/simulate-home.py` (needs `pip install paho-mqtt`) creates five rooms with sensors and switches and keeps sending readings. `--alarms` adds smoke and leak alarms, which send real email or text messages if those are set up. `--cleanup` removes only what it created.
- **End-to-end check:** `powershell -File tools/e2e-mock-sensors.ps1` tests sensor messages, alarms, commands and broker permissions, then deletes its test data.

Both read `mosquitto/config/board-password.txt` and the secrets file.

## If something fails

| Problem | Check |
|---|---|
| API stops at start | The secrets file has `Jwt:Key` and `Mqtt:Password`; delete an old database file |
| API cannot reach the broker or MongoDB | `docker ps`, then `docker logs mqtt_broker` or `docker logs mongodb` |
| Broker refuses a login | `mosquitto/config/pwfile` exists, then restart with `docker restart mqtt_broker` |
| A sensor's readings do not show | The sensor is added in the app under the exact name the board sends |
| A device "did not answer" | The board is online and listens on that device's board address |
