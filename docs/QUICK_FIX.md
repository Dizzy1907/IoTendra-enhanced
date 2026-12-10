# Quick Fix: LED Not Responding from UI

## Most Likely Issues

### 1. Check Backend MQTT Publisher Connection

The backend needs to connect to MQTT broker. Check logs at `src/IoTendra.Api/logs/iotendra-*.txt` for:

```
MQTT Publisher connected to localhost:1883
```

If you see connection errors, the MQTT broker might not be running.

**Fix:**
```bash
# Start MQTT broker
docker-compose up -d

# Verify it's running
docker ps | findstr mosquitto
```

### 2. Check Arduino Connection

Open Arduino Serial Monitor (115200 baud) and verify:

```
✓ WiFi connected!
  IP Address: 192.168.1.XXX
🔌 Connecting to MQTT broker... connected!
📥 Subscribed to:
   - home/commands/#
```

If Arduino shows `failed (rc=-2)` or `failed (rc=-4)`:
- **rc=-2**: Can't connect to broker (wrong IP or broker not running)
- **rc=-4**: Wrong username/password

**Fix:**
1. Get your PC's IP: `ipconfig` (look for IPv4 Address like 192.168.1.XXX)
2. Update Arduino code:
   ```cpp
   const char* MQTT_SERVER = "192.168.1.XXX";  // Your PC's IP
   ```
3. Re-upload to ESP32

### 3. Test MQTT Manually

**Test if backend can publish:**
```bash
# In PowerShell
.\test-mqtt.ps1
```

**Or manually:**
```bash
mosquitto_pub -h localhost -p 1883 -u admin -P <mqtt-admin-password> ^
  -t "home/commands/parent_bedroom/light/3" ^
  -m "{\"Command\":\"ON\"}"
```

Watch Arduino Serial Monitor - you should see:
```
📨 MQTT Message Received
Topic: home/commands/parent_bedroom/light/3
Payload: {"Command":"ON"}
💡 Night Light command: ON
   → Light ON
```

### 4. Check Device in Database

The device must exist and be claimed. Open database:
```bash
# Install DB Browser for SQLite
# Open: src/IoTendra.Api/IoTendra_Local.db
```

Run query:
```sql
SELECT * FROM Devices WHERE SerialNumber = 'PBEDROOM-LIT-3';
```

Verify:
- `MqttTopic` = `parent_bedroom/light/3`
- `TenantId` is NOT NULL (device is claimed)
- `Type` = 1 (Actuator)

### 5. Test from UI

1. Login to UI (http://localhost:4201)
2. Go to Home or Device Management
3. Find "Parent Bedroom Night Light"
4. Click toggle

**Watch these simultaneously:**
- **Browser DevTools Console**: Should show API call to `/api/devices/{id}/control`
- **Backend Logs**: Should show "Sent MQTT command ON to device..."
- **Arduino Serial Monitor**: Should show "📨 MQTT Message Received"
- **LED**: Should turn ON/OFF

### 6. Common Mistakes

❌ **Arduino IP is wrong** - Update `MQTT_SERVER` to your PC's IP
❌ **MQTT broker not running** - Run `docker-compose up -d`
❌ **Device not claimed** - Claim it from Device Management page
❌ **Wrong MQTT topic** - Verify in database matches Arduino subscription
❌ **LED not connected** - Check GPIO 12 wiring

### 7. Verify Complete Flow

```
UI Click
  ↓
POST /api/devices/{id}/control {"command":"toggle"}
  ↓
Backend: ControlDeviceCommandHandler
  ↓
Backend: MqttPublisherService.PublishCommandAsync()
  ↓
MQTT Broker (localhost:1883)
  ↓
Topic: home/commands/parent_bedroom/light/3
  ↓
Arduino: mqttCallback()
  ↓
Arduino: handleNightLightCommand()
  ↓
digitalWrite(LED_PIN, HIGH/LOW)
  ↓
LED ON/OFF ✅
```

## Quick Diagnostic Commands

```powershell
# 1. Check Docker
docker ps

# 2. Check MQTT port
netstat -an | findstr 1883

# 3. Get your IP
ipconfig | findstr IPv4

# 4. Test MQTT publish
mosquitto_pub -h localhost -p 1883 -u admin -P <mqtt-admin-password> -t "home/commands/parent_bedroom/light/3" -m "{\"Command\":\"ON\"}"

# 5. Subscribe to all commands (watch for messages)
mosquitto_sub -h localhost -p 1883 -u admin -P <mqtt-admin-password> -t "home/commands/#" -v
```

## Still Not Working?

1. **Check backend is running**: http://localhost:5083/health
2. **Check frontend is running**: http://localhost:4201
3. **Check you're logged in**: JWT token in localStorage
4. **Check device ID**: Copy from DevTools Network tab
5. **Enable verbose logging**: Set `Logging:LogLevel:Default` to `Debug` in appsettings.Development.json
