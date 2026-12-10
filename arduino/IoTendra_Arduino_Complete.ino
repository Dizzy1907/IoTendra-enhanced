/*
 * IoTendra Smart Home - Complete Arduino/ESP32 Controller
 *
 * This code connects to the IoTendra backend via MQTT and handles:
 *
 * SENSORS (Input):
 * - BME280: Temperature, Humidity & Pressure (I2C: SDA=21, SCL=22)
 * - PIR: Motion detection (GPIO 27)
 * - LDR: Light level (GPIO 36)
 *
 * ACTUATORS (Output):
 * - Servo: Hall Front Door - rotates 90° (GPIO 13)
 * - LED: Parent Bedroom Night Light (GPIO 12)
 * - Buzzer: Alert system (GPIO 14)
 *
 * Required Libraries:
 * - WiFi (built-in)
 * - PubSubClient
 * - ArduinoJson
 * - ESP32Servo
 * - Adafruit BME280 library
 * - Adafruit Unified Sensor library
 */

#include <WiFi.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BME280.h>

// ==================== CONFIGURATION ====================
// WiFi credentials - CHANGE THESE!
const char* WIFI_SSID = "YOUR_WIFI_SSID";          // your home Wi-Fi name
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";  // your Wi-Fi password
// MQTT Broker Settings
const char* MQTT_SERVER = "YOUR_MQTT_BROKER_IP";   // the computer running the broker
const int MQTT_PORT = 1883;                       // ✓ Correct (matches backend)
const char* MQTT_USERNAME = "board";  // not "admin": this user can only send readings and listen for commands
const char* MQTT_PASSWORD = "PUT_BOARD_PASSWORD_HERE";  // from mosquitto/config/board-password.txt
const char* MQTT_CLIENT_ID = "IoTendra_ESP32_Complete";  // ✓ Can keep this

// ==================== PIN DEFINITIONS ====================
// Sensors (Input)
// BME280 uses I2C: SDA = GPIO 21, SCL = GPIO 22 (default for ESP32)
#define PIR_PIN 27          // PIR Motion Sensor
#define LDR_PIN 34          // LDR Light Sensor (ADC)

// Actuators (Output)
#define SERVO_PIN 13        // Servo for Hall Front Door
#define LED_PIN 12          // LED for Parent Bedroom Night Light
#define BUZZER_PIN 14       // Buzzer for Alerts

// Servo Calibration (Asymmetric speeds to compensate for motor inconsistency)
#define SERVO_SPEED_OPEN 97     // Reduced from 100 (was too fast)
#define SERVO_SPEED_CLOSE 76    // Increased from 80 (distance from 90; was too slow)
#define SERVO_STOP 90
#define SERVO_ROTATION_TIME 800 // 800ms for 90 degrees

// ==================== MQTT TOPICS ====================
// Topics to subscribe (commands from IoTendra)
const char* TOPIC_COMMANDS = "home/commands/#";
const char* TOPIC_ALERTS = "home/alerts/buzzer";

// Specific device topics
const char* TOPIC_DOOR_CMD = "home/commands/hall/door/1";
const char* TOPIC_NIGHTLIGHT_CMD = "home/commands/parent_bedroom/light/3";

// Topics to publish (sensor data to IoTendra)
const char* TOPIC_SENSORS = "home/sensors/data";
const char* TOPIC_STATUS = "home/sensors/status";

// ==================== GLOBAL OBJECTS ====================
WiFiClient espClient;
PubSubClient mqttClient(espClient);
Servo doorServo;
Adafruit_BME280 bme;  // I2C sensor

// ==================== STATE VARIABLES ====================
// Actuator states
bool doorOpen = false;
Preferences saved;  // keeps the door state through a power cut
bool nightLightOn = false;
bool alertActive = false;

// Sensor values
float temperature = 0;
float humidity = 0;
bool motionDetected = false;
int lightLevel = 0;

// Timing
unsigned long lastReconnectAttempt = 0;
unsigned long lastSensorRead = 0;
unsigned long lastStatusPublish = 0;
const unsigned long SENSOR_READ_INTERVAL = 2000;  // Read sensors every 2 seconds
const unsigned long STATUS_INTERVAL = 30000;      // Publish status every 30 seconds

// Motion detection timing
unsigned long lastMotionTime = 0;
unsigned long motionDetectedTime = 0;
const unsigned long MOTION_COOLDOWN = 1000;      // 1 second cooldown between motion events
const unsigned long MOTION_HOLD_TIME = 2000;     // Keep motion active for 2 seconds

// ==================== SETUP ====================
void setup() {
  saved.begin("iotendra");
  doorOpen = saved.getBool("door", false);
  Serial.begin(115200);
  delay(1000);

  Serial.println("\n\n╔════════════════════════════════════════╗");
  Serial.println("║   IoTendra Smart Home Controller       ║");
  Serial.println("║   Complete Version with All Sensors    ║");
  Serial.println("╚════════════════════════════════════════╝\n");

  // Initialize pins
  setupPins();

  // Initialize I2C
  Wire.begin();

  // Initialize BME280 sensor
  if (!bme.begin(0x76)) {  // Try address 0x76 first
    Serial.println("⚠ BME280 not found at 0x76, trying 0x77...");
    if (!bme.begin(0x77)) {  // Try alternate address
      Serial.println("✗ Could not find BME280 sensor! Check wiring.");
    } else {
      Serial.println("✓ BME280 initialized at 0x77");
    }
  } else {
    Serial.println("✓ BME280 initialized at 0x76");
  }

  // Initialize servo pins but don't attach yet to prevent creeping
  pinMode(SERVO_PIN, OUTPUT);
  digitalWrite(SERVO_PIN, LOW);

  // Connect to WiFi
  setupWiFi();

  // Setup MQTT
  setupMQTT();

  Serial.println("\n✓ Setup complete! Monitoring sensors...\n");
}

void setupPins() {
  // Output pins
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  // Input pins
  pinMode(PIR_PIN, INPUT);

  // ADC pins are input by default
  // GPIO 34, 35, 36 are input-only pins on ESP32

  // Initialize outputs to OFF
  digitalWrite(LED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  Serial.println("✓ Pins initialized");
}

// ==================== MAIN LOOP ====================
void loop() {
  // Maintain MQTT connection (only if WiFi is connected)
  if (WiFi.status() == WL_CONNECTED) {
    if (!mqttClient.connected()) {
      unsigned long now = millis();
      if (now - lastReconnectAttempt > 5000) {
        lastReconnectAttempt = now;
        reconnectMQTT();
      }
    } else {
      mqttClient.loop();
    }
  }

  // Handle Serial Commands (USB)
  handleSerialCommands();

  // Read sensors periodically
  unsigned long now = millis();
  if (now - lastSensorRead >= SENSOR_READ_INTERVAL) {
    lastSensorRead = now;
    readAllSensors();
    
    // Always print to Serial for USB monitoring
    printSensorValues();
  }

  // Check for motion (with interrupt-like behavior)
  checkMotion();

  // Update buzzer (beeping pattern when alert active)
  updateBuzzer();

  // Publish status periodically (only if MQTT is connected)
  if (mqttClient.connected() && (now - lastStatusPublish >= STATUS_INTERVAL)) {
    lastStatusPublish = now;
    publishStatus();
  }
}

// ==================== WIFI SETUP ====================
void setupWiFi() {
  Serial.print("📶 Connecting to WiFi: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) { // Reduced to 10 seconds (20 * 500ms)
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✓ WiFi connected!");
    Serial.print("  IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n⚠ WiFi connection failed! Continuing in OFFLINE / SERIAL mode...");
    Serial.println("  You can still control devices via USB Serial commands.");
  }
}

// ==================== MQTT SETUP ====================
void setupMQTT() {
  mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);
  mqttClient.setBufferSize(1024);
  Serial.println("✓ MQTT client configured");
}

void reconnectMQTT() {
  Serial.print("🔌 Connecting to MQTT broker...");

  if (mqttClient.connect(MQTT_CLIENT_ID, MQTT_USERNAME, MQTT_PASSWORD)) {
    Serial.println(" connected!");

    // Subscribe to command topics
    mqttClient.subscribe(TOPIC_COMMANDS);
    mqttClient.subscribe(TOPIC_ALERTS);

    Serial.println("📥 Subscribed to:");
    Serial.println("   - home/commands/#");
    Serial.println("   - home/alerts/buzzer");

    // Publish initial status
    publishStatus();
  } else {
    Serial.print(" failed (rc=");
    Serial.print(mqttClient.state());
    Serial.println(") - retrying in 5 seconds");
  }
}

// ==================== STATE REPORTS ====================
// The server changes a device only after the board reports it. See README "Command protocol".
// commandId is empty for reports nobody asked for.
void reportState(const char* devicePath, bool on, const char* commandId) {
  if (!mqttClient.connected()) return;

  StaticJsonDocument<128> doc;
  doc["State"] = on ? "ON" : "OFF";
  if (commandId[0] != '\0') doc["CommandId"] = commandId;

  char buffer[128];
  serializeJson(doc, buffer);
  String topic = String("home/status/") + devicePath;
  mqttClient.publish(topic.c_str(), buffer);
}

// ==================== MQTT CALLBACK ====================
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  // Convert payload to string
  char message[length + 1];
  memcpy(message, payload, length);
  message[length] = '\0';

  Serial.println("\n┌─────────────────────────────────────┐");
  Serial.println("│  📨 MQTT Message Received           │");
  Serial.println("├─────────────────────────────────────┤");
  Serial.print("│  Topic: ");
  Serial.println(topic);
  Serial.print("│  Payload: ");
  Serial.println(message);
  Serial.println("└─────────────────────────────────────┘");

  // Parse JSON
  StaticJsonDocument<384> doc;
  DeserializationError error = deserializeJson(doc, message);

  if (error) {
    Serial.print("⚠ JSON parse error: ");
    Serial.println(error.c_str());
    return;
  }

  const char* command = doc["Command"] | "";
  const char* commandId = doc["CommandId"] | "";

  // Handle alert buzzer
  if (strcmp(topic, TOPIC_ALERTS) == 0) {
    bool alert = doc["Alert"] | false;
    handleAlertCommand(alert);
    return;
  }

  // Handle Hall Front Door
  if (strstr(topic, "hall/door/1") != NULL) {
    handleDoorCommand(command);
    reportState("hall/door/1", doorOpen, commandId);
    return;
  }

  // Handle Parent Bedroom Night Light
  if (strstr(topic, "parent_bedroom/light/3") != NULL) {
    handleNightLightCommand(command);
    reportState("parent_bedroom/light/3", nightLightOn, commandId);
    return;
  }
}

// ==================== SENSOR READING ====================
void readAllSensors() {
  // Read BME280 (Temperature, Humidity & Pressure)
  temperature = bme.readTemperature();
  humidity = bme.readHumidity();
  // Note: Pressure is available via bme.readPressure() / 100.0F for hPa

  // Read Light Level (LDR)
  lightLevel = analogRead(LDR_PIN);

  // Publish sensor data
  publishSensorData();
}


void checkMotion() {
  int pirState = digitalRead(PIR_PIN);
  unsigned long now = millis();

  // If PIR detects motion
  if (pirState == HIGH) {
    if (!motionDetected) {
      // Motion just started - check cooldown
      if (now - lastMotionTime > MOTION_COOLDOWN) {
        motionDetected = true;
        motionDetectedTime = now;
        lastMotionTime = now;

        Serial.println("🚨 MOTION DETECTED!");
        publishMotionEvent(true);
      }
    } else {
      // Motion is ongoing - update the detection time
      motionDetectedTime = now;
    }
  }

  // Clear motion state only after it's been inactive for MOTION_HOLD_TIME
  if (motionDetected && (now - motionDetectedTime > MOTION_HOLD_TIME)) {
    motionDetected = false;
    Serial.println("✓ Motion cleared (after 2 seconds)");
    publishMotionEvent(false);
  }
}

// ==================== MQTT PUBLISHING ====================
void publishSensorData() {
  if (!mqttClient.connected()) return;

  // Publish Temperature sensor separately
  StaticJsonDocument<128> tempDoc;
  tempDoc["DeviceName"] = "Temperature Sensor";
  tempDoc["temperature"] = temperature;
  char tempBuffer[128];
  serializeJson(tempDoc, tempBuffer);
  mqttClient.publish(TOPIC_SENSORS, tempBuffer);

  // Publish Humidity sensor separately
  StaticJsonDocument<128> humDoc;
  humDoc["DeviceName"] = "Humidity Sensor";
  humDoc["humidity"] = humidity;
  char humBuffer[128];
  serializeJson(humDoc, humBuffer);
  mqttClient.publish(TOPIC_SENSORS, humBuffer);

  // Publish Light sensor separately
  StaticJsonDocument<128> lightDoc;
  lightDoc["DeviceName"] = "Light Sensor";
  lightDoc["lightAnalog"] = lightLevel;  // Backend expects "lightAnalog" not "light"
  char lightBuffer[128];
  serializeJson(lightDoc, lightBuffer);
  mqttClient.publish(TOPIC_SENSORS, lightBuffer);

  // Publish Motion sensor separately (always, not just on change)
  StaticJsonDocument<128> motionDoc;
  motionDoc["DeviceName"] = "Motion Sensor";
  motionDoc["motion"] = motionDetected ? 1 : 0;
  char motionBuffer[128];
  serializeJson(motionDoc, motionBuffer);
  mqttClient.publish(TOPIC_SENSORS, motionBuffer);
}

void publishMotionEvent(bool detected) {
  if (!mqttClient.connected()) return;

  StaticJsonDocument<128> doc;
  doc["DeviceName"] = "Motion Sensor";  // Match your device name in IoTendra
  doc["motion"] = detected ? 1 : 0;

  char buffer[128];
  serializeJson(doc, buffer);

  mqttClient.publish(TOPIC_SENSORS, buffer);
}

void publishStatus() {
  if (!mqttClient.connected()) return;

  reportState("hall/door/1", doorOpen, "");
  reportState("parent_bedroom/light/3", nightLightOn, "");

  StaticJsonDocument<384> doc;

  doc["DeviceName"] = "IoTendra_ESP32";
  doc["DoorState"] = doorOpen ? "OPEN" : "CLOSED";
  doc["NightLightState"] = nightLightOn ? "ON" : "OFF";
  doc["AlertActive"] = alertActive;
  doc["Temperature"] = temperature;
  doc["Humidity"] = humidity;
  doc["LightLevel"] = lightLevel;
  doc["Motion"] = motionDetected;
  doc["Uptime"] = millis() / 1000;
  doc["WiFiSignal"] = WiFi.RSSI();
  doc["FreeHeap"] = ESP.getFreeHeap();

  char buffer[384];
  serializeJson(doc, buffer);

  if (mqttClient.publish(TOPIC_STATUS, buffer)) {
    Serial.println("📤 Status published");
  }
}

// ==================== ACTUATOR CONTROL ====================
void handleDoorCommand(const char* command) {
  Serial.print("🚪 Door command: ");
  Serial.println(command);

  bool shouldChange = false;
  int targetSpeed = SERVO_STOP;

  if (strcmp(command, "ON") == 0 || strcmp(command, "OPEN") == 0) {
    if (!doorOpen) {
      doorOpen = true;
      targetSpeed = SERVO_SPEED_OPEN;
      shouldChange = true;
      Serial.println("   → Opening door...");
    }
  }
  else if (strcmp(command, "OFF") == 0 || strcmp(command, "CLOSE") == 0) {
    if (doorOpen) {
      doorOpen = false;
      targetSpeed = SERVO_SPEED_CLOSE;
      shouldChange = true;
      Serial.println("   → Closing door...");
    }
  }
  else if (strcmp(command, "TOGGLE") == 0) {
    doorOpen = !doorOpen;
    targetSpeed = doorOpen ? SERVO_SPEED_OPEN : SERVO_SPEED_CLOSE;
    shouldChange = true;
    Serial.print("   → Toggling door to: ");
    Serial.println(doorOpen ? "OPEN" : "CLOSED");
  }

  if (shouldChange) {
    // Saved as open before opening and as closed only after closing, so a power cut halfway reads as open.
    if (doorOpen) saved.putBool("door", true);
    doorServo.attach(SERVO_PIN);
    doorServo.write(targetSpeed);
    delay(SERVO_ROTATION_TIME);
    doorServo.write(SERVO_STOP);
    delay(50); // Small buffer to ensure stop signal is processed
    doorServo.detach();
    if (!doorOpen) saved.putBool("door", false);
    Serial.println("   ✓ Movement complete (Servo Detached)");
  }

  publishStatus();
}

void handleNightLightCommand(const char* command) {
  Serial.print("💡 Night Light command: ");
  Serial.println(command);

  if (strcmp(command, "ON") == 0) {
    nightLightOn = true;
    digitalWrite(LED_PIN, HIGH);
    Serial.println("   → Light ON");
  }
  else if (strcmp(command, "OFF") == 0) {
    nightLightOn = false;
    digitalWrite(LED_PIN, LOW);
    Serial.println("   → Light OFF");
  }
  else if (strcmp(command, "TOGGLE") == 0) {
    nightLightOn = !nightLightOn;
    digitalWrite(LED_PIN, nightLightOn ? HIGH : LOW);
    Serial.print("   → Light TOGGLED to ");
    Serial.println(nightLightOn ? "ON" : "OFF");
  }

  publishStatus();
}

void handleAlertCommand(bool active) {
  Serial.print("🔔 Alert command: ");
  Serial.println(active ? "ACTIVE" : "CLEARED");

  alertActive = active;

  if (!alertActive) {
    digitalWrite(BUZZER_PIN, LOW);
    Serial.println("   → Buzzer OFF");
  } else {
    Serial.println("   → Buzzer ACTIVE (beeping)");
  }
}

void updateBuzzer() {
  if (alertActive) {
    // Beeping pattern: 500ms on, 500ms off
    static unsigned long lastToggle = 0;
    static bool buzzerState = false;

    unsigned long now = millis();
    if (now - lastToggle > 500) {
      lastToggle = now;
      buzzerState = !buzzerState;
      digitalWrite(BUZZER_PIN, buzzerState ? HIGH : LOW);
    }
  }
}

// ==================== SERIAL CONTROL ====================
void handleSerialCommands() {
  if (Serial.available() > 0) {
    String input = Serial.readStringUntil('\n');
    input.trim();
    input.toLowerCase();

    if (input.length() == 0) return;

    Serial.print("⌨ Serial Command: ");
    Serial.println(input);

    if (input == "door open") {
      handleDoorCommand("OPEN");
    } 
    else if (input == "door close") {
      handleDoorCommand("CLOSE");
    }
    else if (input == "light on") {
      handleNightLightCommand("ON");
    }
    else if (input == "light off") {
      handleNightLightCommand("OFF");
    }
    else if (input == "buzzer on") {
      handleAlertCommand(true);
    }
    else if (input == "buzzer off") {
      handleAlertCommand(false);
    }
    else if (input == "help") {
      Serial.println("\n--- Available Commands ---");
      Serial.println("door open    - Open front door");
      Serial.println("door close   - Close front door");
      Serial.println("light on     - Turn on night light");
      Serial.println("light off    - Turn off night light");
      Serial.println("buzzer on    - Activate alert buzzer");
      Serial.println("buzzer off   - Deactivate alert buzzer");
      Serial.println("help         - Show this list");
      Serial.println("--------------------------\n");
    }
    else {
      Serial.println("Unknown command. Type 'help' for a list of commands.");
    }
  }
}

// ==================== UTILITY FUNCTIONS ====================
void printSensorValues() {
  Serial.println("\n┌─────────────────────────────────────┐");
  Serial.println("│       Current Sensor Values         │");
  Serial.println("├─────────────────────────────────────┤");
  Serial.printf("│  🌡 Temperature: %.1f °C\n", temperature);
  Serial.printf("│  💧 Humidity: %.1f %%\n", humidity);
  Serial.printf("│  ☀ Light Level: %d\n", lightLevel);
  Serial.printf("│  🏃 Motion: %s\n", motionDetected ? "YES" : "NO");
  Serial.println("└─────────────────────────────────────┘\n");
}
