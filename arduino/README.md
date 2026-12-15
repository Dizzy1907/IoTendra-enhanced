# Arduino guide (ESP32)

## Sketches

| File | What it does |
|---|---|
| `IoTendra_Arduino_Complete.ino` | The board program: door servo (continuous rotation), night light, alarm buzzer, BME280, motion and light sensors |
| `Servo_Test_Calibration.ino` | Finds the speed and time for a quarter turn of a continuous rotation servo |
| `HC_SR04_Test.ino` | Checks an ultrasonic distance sensor |

Open one sketch at a time in the Arduino IDE; each needs its own folder with the same name.

## Libraries

Install from **Sketch > Include Library > Manage Libraries**: `PubSubClient`, `ArduinoJson`, `ESP32Servo`, `Adafruit BME280` and `Adafruit Unified Sensor`.

## Settings to change

At the top of the board program:

```cpp
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* MQTT_SERVER = "192.168.1.100";   // the computer running the broker
const char* MQTT_USERNAME = "board";         // not "admin"
const char* MQTT_PASSWORD = "BOARD_PASSWORD";
```

**Do not commit your real Wi-Fi or broker passwords.**

## Match the board to the app

**Devices.** The board program listens for a door and a night light:

```cpp
const char* TOPIC_DOOR_CMD = "home/commands/hall/door/1";
const char* TOPIC_NIGHTLIGHT_CMD = "home/commands/parent_bedroom/light/3";
```

Add the two devices in the app, then replace the part after `home/commands/` with each device's **Board address** from Settings > Devices.

**Sensors.** Add sensors named exactly `Temperature Sensor`, `Humidity Sensor`, `Light Sensor` and `Motion Sensor`, or change the names in the sketch.

Smoke and water leak sensors are not in this program. The [MQTT reference](../docs/MQTT.md) gives the message format and how often to send it.

## Wiring

| ESP32 pin | Part | Used by |
|---|---|---|
| GPIO 13 | Servo signal | board program |
| GPIO 12 | LED, through a 220 Ω resistor | board program |
| GPIO 14 | Active buzzer (+) | board program |
| GPIO 21 / 22 | BME280 SDA / SCL | board program |
| GPIO 27 | PIR motion sensor output | board program |
| GPIO 34 | Light sensor (LDR) voltage divider | board program |
| GPIO 32 / 33 | HC-SR04 TRIG / ECHO | distance test |

Light sensor divider:

```
3.3V ── 10 kΩ ──┬── GPIO 34
                └── LDR ── GND
```

Safety:

- Power the servo from a separate 5 V supply, not from the ESP32's 3.3 V pin, and connect the grounds together.
- ESP32 pins accept 3.3 V at most. Put a voltage divider on the HC-SR04 ECHO pin.
- Disconnect power before changing wires.

## Problems

| Problem | Check |
|---|---|
| No Wi-Fi | Network name and password; ESP32 uses 2.4 GHz only |
| No MQTT connection | Computer's IP address, user `board`, its password, firewall port 1883 |
| App says the device did not answer | The topic in the sketch matches the device's Board address |
| ESP32 keeps restarting | The servo is drawing power from the board |
| BME280 not found | SDA and SCL wiring; the sketch tries addresses 0x76 and 0x77 |

Open the Serial Monitor at 115200 baud to see what the board is doing.
