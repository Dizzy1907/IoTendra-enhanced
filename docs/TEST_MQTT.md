# MQTT LED Control Test Guide

## Problem
LED on GPIO 12 (Parent Bedroom Night Light) is not responding to UI commands.

## Architecture
```
UI (Angular) 
  → Backend API (/api/devices/{id}/control) 
  → MqttPublisherService 
  → MQTT Broker (192.168.1.140:1883)
  → Arduino ESP32 (subscribes to home/commands/#)
```

## Device Info
- **Device Name**: Parent Bedroom Night Light
- **Serial Number**: PBEDROOM-LIT-3
- **MQTT Topic**: parent_bedroom/light/3
- **Command Topic**: home/commands/parent_bedroom/light/3
- **Arduino Pin**: GPIO 12

## Test Steps

### 1. Verify Device Exists in Database
Open the database file: `src/IoTendra.Api/IoTendra_Local.db`

Check if device exists:
```sql
SELECT * FROM Devices WHERE SerialNumber = 'PBEDROOM-LIT-3';
```

Expected result:
- Name: Parent Bedroom Night Light
- MqttTopic: parent_bedroom/light/3
- Type: Actuator

### 2. Test MQTT Broker Connection
Install mosquitto clients:
```bash
# Windows (using chocolatey)
choco install mosquitto

# Or download from: https://mosquitto.org/download/
```

Test publish command manually:
```bash
mosquitto_pub -h 192.168.1.140 -p 1883 -u admin -P <mqtt-admin-password> ^
  -t "home/commands/parent_bedroom/light/3" ^
  -m "{\"Command\":\"ON\",\"Value\":null,\"Timestamp\":\"2025-01-18T12:00:00Z\"}"
```

### 3. Monitor MQTT Messages
Open two terminals:

**Terminal 1 - Subscribe to all commands:**
```bash
mosquitto_sub -h 192.168.1.140 -p 1883 -u admin -P <mqtt-admin-password> -t "home/commands/#" -v
```

**Terminal 2 - Test from UI or send manual command:**
```bash
mosquitto_pub -h 192.168.1.140 -p 1883 -u admin -P <mqtt-admin-password> ^
  -t "home/commands/parent_bedroom/light/3" ^
  -m "{\"Command\":\"ON\"}"
```

### 4. Check Arduino Serial Monitor
Open Arduino IDE Serial Monitor (115200 baud) and look for:
```
📨 MQTT Message Received
Topic: home/commands/parent_bedroom/light/3
Payload: {"Command":"ON",...}
💡 Night Light command: ON
   → Light ON
```

### 5. Test Backend API Directly
Use Postman or curl:

**Login:**
```bash
curl -X POST http://localhost:5083/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"username\":\"admin\",\"password\":\"123456\"}"
```

Copy the JWT token from response.

**Get Device ID:**
```bash
curl -X GET http://localhost:5083/api/devices ^
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Find the device with SerialNumber "PBEDROOM-LIT-3" and copy its ID.

**Send Control Command:**
```bash
curl -X POST http://localhost:5083/api/devices/{DEVICE_ID}/control ^
  -H "Authorization: Bearer YOUR_JWT_TOKEN" ^
  -H "Content-Type: application/json" ^
  -d "{\"command\":\"toggle\",\"value\":null}"
```

### 6. Check Backend Logs
Look at `logs/iotendra-*.txt` for:
```
Sent MQTT command ON to device Parent Bedroom Night Light on topic parent_bedroom/light/3
```

Or errors like:
```
Failed to send MQTT command to device Parent Bedroom Night Light
```

## Common Issues & Solutions

### Issue 1: MQTT Broker Not Running
**Symptom**: Arduino shows "failed (rc=-2)"
**Solution**: 
```bash
# Check if Mosquitto is running
docker ps | findstr mosquitto

# Start if not running
docker-compose up -d
```

### Issue 2: Wrong IP Address
**Symptom**: Arduino can't connect to MQTT
**Solution**: Update Arduino code with correct IP:
```cpp
const char* MQTT_SERVER = "192.168.1.140";  // Your PC's IP
```

Find your IP:
```bash
ipconfig | findstr IPv4
```

### Issue 3: Backend MQTT Publisher Not Connected
**Symptom**: Backend logs show "Failed to connect MQTT Publisher"
**Solution**: Check `src/IoTendra.Api/appsettings.Development.local.json` (the password is the broker's `admin` password; host, port and user are in `appsettings.json`):
```json
{
  "Mqtt": {
    "Host": "127.0.0.1",
    "Port": 1883,
    "Username": "admin",
    "Password": "<broker admin password>"
  }
}
```

### Issue 4: Device Not Added
**Symptom**: Control command returns 404
**Solution**: Add the device first under Settings > Devices

### Issue 5: Arduino Not Subscribed
**Symptom**: Arduino doesn't receive messages
**Solution**: Check Arduino Serial Monitor for:
```
📥 Subscribed to:
   - home/commands/#
```

## Quick Debug Checklist
- [ ] MQTT Broker running (docker ps)
- [ ] Arduino connected to WiFi (check Serial Monitor)
- [ ] Arduino connected to MQTT (check Serial Monitor)
- [ ] Backend API running (http://localhost:5083/health)
- [ ] Device exists in database
- [ ] Device is claimed by tenant
- [ ] JWT token is valid
- [ ] MQTT topic matches (parent_bedroom/light/3)
- [ ] LED physically connected to GPIO 12

## Expected Flow
1. User clicks toggle in UI
2. Angular sends POST to `/api/devices/{id}/control`
3. Backend ControlDeviceCommandHandler:
   - Updates device state in database
   - Calls MqttPublisherService.PublishCommandAsync()
4. MqttPublisherService publishes to `home/commands/parent_bedroom/light/3`
5. Arduino receives message in mqttCallback()
6. Arduino calls handleNightLightCommand()
7. LED turns ON/OFF via digitalWrite(LED_PIN, HIGH/LOW)
