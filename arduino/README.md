# IoTendra Arduino/ESP32 Controller

This Arduino code connects physical devices to the IoTendra Smart Home system via MQTT.

## Features

| Component | IoTendra Device | Pin | Function |
|-----------|-----------------|-----|----------|
| Servo Motor | Hall Front Door | GPIO 13 | Rotates 90° to open/close door |
| LED | Parent Bedroom Night Light | GPIO 12 | On/Off control |
| Buzzer | Alert System | GPIO 14 | Sounds when alert is triggered |

## Hardware Requirements

- ESP32 Development Board (or ESP8266 with modifications)
- SG90 Servo Motor
- LED (any color) + 220Ω resistor
- Active Buzzer (5V)
- Jumper wires
- Breadboard

## Wiring Diagram

```
ESP32          Component
─────          ─────────
GPIO 13  ────  Servo Signal (Orange wire)
GPIO 12  ────  LED Anode (+) through 220Ω resistor
GPIO 14  ────  Buzzer (+)
3.3V     ────  Servo VCC (Red wire)
GND      ────  Servo GND (Brown wire), LED Cathode (-), Buzzer (-)
```

## Software Requirements

Install these libraries in Arduino IDE:

1. **PubSubClient** - MQTT client
   - Sketch → Include Library → Manage Libraries → Search "PubSubClient"

2. **ArduinoJson** - JSON parsing
   - Sketch → Include Library → Manage Libraries → Search "ArduinoJson"

3. **ESP32Servo** - Servo control for ESP32
   - Sketch → Include Library → Manage Libraries → Search "ESP32Servo"

## Configuration

Edit these values in the code:

```cpp
// WiFi credentials
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// MQTT Broker settings
const char* MQTT_SERVER = "YOUR_MQTT_BROKER_IP";  // Your computer's IP address
const int MQTT_PORT = 1883;
const char* MQTT_USERNAME = "admin";
const char* MQTT_PASSWORD = "123456";
```

## MQTT Topics

### Subscribed Topics (Commands from IoTendra)

| Topic | Description | Payload Example |
|-------|-------------|-----------------|
| `home/commands/hall/door/1` | Hall Front Door control | `{"Command": "ON"}` |
| `home/commands/parent_bedroom/light/3` | Night Light control | `{"Command": "TOGGLE"}` |
| `home/alerts/buzzer` | Alert buzzer control | `{"Alert": true}` |

### Published Topics (Status to IoTendra)

| Topic | Description |
|-------|-------------|
| `home/sensors/status` | Device status every 30 seconds |

## Commands

| Command | Action |
|---------|--------|
| `ON` | Turn on / Open |
| `OFF` | Turn off / Close |
| `TOGGLE` | Toggle current state |

## How It Works

1. **Door Control (Servo)**
   - When you control "Hall Front Door" from IoTendra dashboard, room card, or 3D view
   - The backend publishes to `home/commands/hall/door/1`
   - Arduino receives the command and rotates the servo:
     - `ON`/`OPEN` → Servo rotates to 90°
     - `OFF`/`CLOSE` → Servo rotates to 0°

2. **Night Light Control (LED)**
   - When you control "Parent Bedroom Night Light" from IoTendra
   - The backend publishes to `home/commands/parent_bedroom/light/3`
   - Arduino turns the LED on or off

3. **Alert Buzzer**
   - When any alarm rule triggers (motion detected, smoke detected, etc.)
   - The backend publishes `{"Alert": true}` to `home/alerts/buzzer`
   - Buzzer starts beeping (500ms on, 500ms off pattern)
   - When user clicks "Dismiss" or alert is cleared → `{"Alert": false}`
   - Buzzer stops immediately

## Troubleshooting

### WiFi Connection Issues
- Check SSID and password
- Ensure ESP32 is within WiFi range
- Check Serial Monitor for connection status

### MQTT Connection Issues
- Verify MQTT broker IP address
- Check if MQTT broker is running (Mosquitto)
- Verify username/password match appsettings.json
- Check firewall settings (port 1883)

### Servo Not Moving
- Check power supply (servo needs stable 5V)
- Verify GPIO pin connection
- Some ESP32 pins don't support PWM - try different pin

### LED Not Working
- Check LED polarity (long leg = anode = +)
- Verify resistor is connected
- Try different GPIO pin

### Buzzer Not Sounding
- Check buzzer polarity
- Verify it's an active buzzer (not passive)
- Try different GPIO pin

## Serial Monitor Output

```
========================================
IoTendra Smart Home Controller
========================================

Connecting to WiFi: MyNetwork
.....
WiFi connected!
IP Address: 192.168.1.105
Connecting to MQTT broker... connected!
Subscribed to topics:
  - home/commands/#
  - home/alerts/buzzer
Status published successfully

--- MQTT Message Received ---
Topic: home/commands/hall/door/1
Payload: {"Command":"ON","Timestamp":"2024-01-18T..."}
Door command received: ON
Door OPENED (Servo: 90 degrees)
-----------------------------
```

## Adding More Devices

To add more physical devices, follow this pattern:

1. Add a new topic constant:
```cpp
const char* TOPIC_NEW_DEVICE = "home/commands/room/device/number";
```

2. Add a handler function:
```cpp
void handleNewDeviceCommand(const char* command) {
  // Your control logic here
}
```

3. Add topic check in `mqttCallback()`:
```cpp
if (strcmp(topic, TOPIC_NEW_DEVICE) == 0) {
  handleNewDeviceCommand(command);
  return;
}
```

4. Make sure the device exists in IoTendra database with matching MQTT topic

## Command protocol (every board must follow this)

`<path>` is the device's MQTT topic in IoTendra, for example `hall/door/1`.

| Direction | Topic | Message |
|---|---|---|
| Server to board | `home/commands/<path>` | `{"Command":"ON","CommandId":"9f1c...","Timestamp":"..."}` |
| Board to server | `home/status/<path>` | `{"State":"ON","CommandId":"9f1c..."}` |

- `ON` means on, open or **unlocked**. `OFF` means off, closed or **locked**.
- Act first, then report the state the device is **really** in, with the same `CommandId`. Reply even if nothing had to change.
- The server waits 5 seconds (`Mqtt:ReplyTimeoutSeconds`). With no reply, the app says the device did not answer and keeps the old state.
- When a device changes on its own (a wall button), and every 30 seconds or so, report without a `CommandId`.
- Never retain command messages, and connect with a clean session, so an old command cannot run later.
- A reply means the board ran the command. Without a position sensor it does not prove that a door moved.
- Rules and timed scenes never unlock a door. Only a person can.

These sketches handle two devices: `hall/door/1` and `parent_bedroom/light/3`. Every other device needs a board that follows the table above,
otherwise the app shows that it did not answer. After a restart the sketches assume the door is closed and the light is off.

