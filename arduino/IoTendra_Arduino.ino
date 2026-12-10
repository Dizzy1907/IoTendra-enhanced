/*
 * IoTendra Smart Home - Arduino/ESP32 Controller
 *
 * This code connects to the IoTendra backend via MQTT and controls:
 * - Servo motor (Hall Front Door - rotates 90 degrees)
 * - LED (Parent Bedroom Night Light)
 * - Buzzer (Alert system - sounds when alert triggered)
 *
 * Hardware Connections:
 * - Servo: GPIO 13 (or any PWM pin)
 * - LED: GPIO 12
 * - Buzzer: GPIO 14
 *
 * MQTT Topics:
 * - Subscribes to: home/commands/# (receives commands)
 * - Subscribes to: home/alerts/buzzer (receives alert state)
 * - Publishes to: home/sensors/status (sends device status)
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>

// ==================== CONFIGURATION ====================
// WiFi credentials
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// MQTT Broker settings (match your appsettings.json)
const char* MQTT_SERVER = "YOUR_MQTT_BROKER_IP";  // e.g., "192.168.1.100" or "127.0.0.1"
const int MQTT_PORT = 1883;
const char* MQTT_USERNAME = "board";  // not "admin": this user can only send readings and listen for commands
const char* MQTT_PASSWORD = "PUT_BOARD_PASSWORD_HERE";  // from mosquitto/config/board-password.txt
const char* MQTT_CLIENT_ID = "IoTendra_Arduino_01";

// ==================== PIN DEFINITIONS ====================
#define SERVO_PIN 13      // Servo for Hall Front Door
#define LED_PIN 12        // LED for Parent Bedroom Night Light
#define BUZZER_PIN 14     // Buzzer for alerts

// ==================== MQTT TOPICS ====================
// Command topics to subscribe
const char* TOPIC_COMMANDS = "home/commands/#";
const char* TOPIC_ALERTS = "home/alerts/buzzer";

// Specific device command topics
const char* TOPIC_DOOR_COMMAND = "home/commands/hall/door/1";
const char* TOPIC_NIGHTLIGHT_COMMAND = "home/commands/parent_bedroom/light/3";

// Status topic to publish
const char* TOPIC_STATUS = "home/sensors/status";

// ==================== GLOBAL OBJECTS ====================
WiFiClient espClient;
PubSubClient mqttClient(espClient);
Servo doorServo;

// ==================== STATE VARIABLES ====================
bool doorOpen = false;          // Hall Front Door state (false = closed, true = open)
bool nightLightOn = false;      // Parent Bedroom Night Light state
bool alertActive = false;       // Buzzer alert state
unsigned long lastReconnectAttempt = 0;
unsigned long lastStatusPublish = 0;
const unsigned long STATUS_INTERVAL = 30000; // Publish status every 30 seconds

// ==================== FUNCTION DECLARATIONS ====================
void setupWiFi();
void setupMQTT();
void reconnectMQTT();
void mqttCallback(char* topic, byte* payload, unsigned int length);
void handleDoorCommand(const char* command);
void handleNightLightCommand(const char* command);
void handleAlertCommand(bool active);
void publishStatus();
void updateBuzzer();

// ==================== SETUP ====================
void setup() {
  Serial.begin(115200);
  Serial.println("\n\n========================================");
  Serial.println("IoTendra Smart Home Controller");
  Serial.println("========================================\n");

  // Initialize pins
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  // Initialize servo
  doorServo.attach(SERVO_PIN);
  doorServo.write(0); // Start with door closed (0 degrees)

  // Turn off LED and buzzer initially
  digitalWrite(LED_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  // Connect to WiFi
  setupWiFi();

  // Setup MQTT
  setupMQTT();

  Serial.println("\nSetup complete! Waiting for commands...\n");
}

// ==================== MAIN LOOP ====================
void loop() {
  // Ensure MQTT connection
  if (!mqttClient.connected()) {
    unsigned long now = millis();
    if (now - lastReconnectAttempt > 5000) {
      lastReconnectAttempt = now;
      reconnectMQTT();
    }
  } else {
    mqttClient.loop();
  }

  // Update buzzer state (continuous beeping when alert is active)
  updateBuzzer();

  // Publish status periodically
  unsigned long now = millis();
  if (now - lastStatusPublish > STATUS_INTERVAL) {
    lastStatusPublish = now;
    publishStatus();
  }
}

// ==================== WIFI SETUP ====================
void setupWiFi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi connected!");
    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nWiFi connection failed! Restarting...");
    ESP.restart();
  }
}

// ==================== MQTT SETUP ====================
void setupMQTT() {
  mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);
  mqttClient.setBufferSize(512); // Increase buffer for JSON messages
}

void reconnectMQTT() {
  Serial.print("Connecting to MQTT broker...");

  if (mqttClient.connect(MQTT_CLIENT_ID, MQTT_USERNAME, MQTT_PASSWORD)) {
    Serial.println(" connected!");

    // Subscribe to command topics
    mqttClient.subscribe(TOPIC_COMMANDS);
    mqttClient.subscribe(TOPIC_ALERTS);

    Serial.println("Subscribed to topics:");
    Serial.println("  - " + String(TOPIC_COMMANDS));
    Serial.println("  - " + String(TOPIC_ALERTS));

    // Publish initial status
    publishStatus();
  } else {
    Serial.print(" failed, rc=");
    Serial.print(mqttClient.state());
    Serial.println(" - will retry in 5 seconds");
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

  Serial.println("\n--- MQTT Message Received ---");
  Serial.print("Topic: ");
  Serial.println(topic);
  Serial.print("Payload: ");
  Serial.println(message);

  // Parse JSON payload
  StaticJsonDocument<384> doc;
  DeserializationError error = deserializeJson(doc, message);

  if (error) {
    Serial.print("JSON parse error: ");
    Serial.println(error.c_str());
    return;
  }

  // Get command from JSON
  const char* command = doc["Command"] | "";
  const char* commandId = doc["CommandId"] | "";

  // Handle alert buzzer
  if (strcmp(topic, TOPIC_ALERTS) == 0) {
    bool alert = doc["Alert"] | false;
    handleAlertCommand(alert);
    return;
  }

  // Handle Hall Front Door command
  if (strcmp(topic, TOPIC_DOOR_COMMAND) == 0) {
    handleDoorCommand(command);
    reportState("hall/door/1", doorOpen, commandId);
    return;
  }

  // Handle Parent Bedroom Night Light command
  if (strcmp(topic, TOPIC_NIGHTLIGHT_COMMAND) == 0) {
    handleNightLightCommand(command);
    reportState("parent_bedroom/light/3", nightLightOn, commandId);
    return;
  }

  // Generic command handling for other topics
  String topicStr = String(topic);

  // Check if it's a door command (contains "door")
  if (topicStr.indexOf("hall/door/1") >= 0) {
    handleDoorCommand(command);
    reportState("hall/door/1", doorOpen, commandId);
  }
  // Check if it's the night light command
  else if (topicStr.indexOf("parent_bedroom/light/3") >= 0) {
    handleNightLightCommand(command);
    reportState("parent_bedroom/light/3", nightLightOn, commandId);
  }

  Serial.println("-----------------------------\n");
}

// ==================== DOOR CONTROL (SERVO) ====================
void handleDoorCommand(const char* command) {
  Serial.print("Door command received: ");
  Serial.println(command);

  if (strcmp(command, "ON") == 0 || strcmp(command, "OPEN") == 0) {
    // Open door - rotate servo to 90 degrees
    doorOpen = true;
    doorServo.write(90);
    Serial.println("Door OPENED (Servo: 90 degrees)");
  }
  else if (strcmp(command, "OFF") == 0 || strcmp(command, "CLOSE") == 0) {
    // Close door - rotate servo to 0 degrees
    doorOpen = false;
    doorServo.write(0);
    Serial.println("Door CLOSED (Servo: 0 degrees)");
  }
  else if (strcmp(command, "TOGGLE") == 0) {
    // Toggle door state
    doorOpen = !doorOpen;
    doorServo.write(doorOpen ? 90 : 0);
    Serial.print("Door TOGGLED to: ");
    Serial.println(doorOpen ? "OPEN" : "CLOSED");
  }

  // Publish updated status
  publishStatus();
}

// ==================== NIGHT LIGHT CONTROL (LED) ====================
void handleNightLightCommand(const char* command) {
  Serial.print("Night Light command received: ");
  Serial.println(command);

  if (strcmp(command, "ON") == 0) {
    nightLightOn = true;
    digitalWrite(LED_PIN, HIGH);
    Serial.println("Night Light ON");
  }
  else if (strcmp(command, "OFF") == 0) {
    nightLightOn = false;
    digitalWrite(LED_PIN, LOW);
    Serial.println("Night Light OFF");
  }
  else if (strcmp(command, "TOGGLE") == 0) {
    nightLightOn = !nightLightOn;
    digitalWrite(LED_PIN, nightLightOn ? HIGH : LOW);
    Serial.print("Night Light TOGGLED to: ");
    Serial.println(nightLightOn ? "ON" : "OFF");
  }

  // Publish updated status
  publishStatus();
}

// ==================== ALERT CONTROL (BUZZER) ====================
void handleAlertCommand(bool active) {
  Serial.print("Alert command received: ");
  Serial.println(active ? "ACTIVE" : "CLEARED");

  alertActive = active;

  if (!alertActive) {
    // Immediately turn off buzzer when alert is cleared
    digitalWrite(BUZZER_PIN, LOW);
    Serial.println("Buzzer OFF - Alert cleared");
  } else {
    Serial.println("Buzzer ACTIVE - Alert triggered!");
  }
}

// Update buzzer state (called in loop for continuous beeping)
void updateBuzzer() {
  if (alertActive) {
    // Create a beeping pattern: 500ms on, 500ms off
    static unsigned long lastBuzzerToggle = 0;
    static bool buzzerState = false;

    unsigned long now = millis();
    if (now - lastBuzzerToggle > 500) {
      lastBuzzerToggle = now;
      buzzerState = !buzzerState;
      digitalWrite(BUZZER_PIN, buzzerState ? HIGH : LOW);
    }
  }
}

// ==================== STATUS PUBLISHING ====================
void publishStatus() {
  reportState("hall/door/1", doorOpen, "");
  reportState("parent_bedroom/light/3", nightLightOn, "");

  StaticJsonDocument<256> doc;

  doc["DeviceName"] = "IoTendra_Arduino_01";
  doc["DoorState"] = doorOpen ? "OPEN" : "CLOSED";
  doc["NightLightState"] = nightLightOn ? "ON" : "OFF";
  doc["AlertActive"] = alertActive;
  doc["Uptime"] = millis() / 1000;
  doc["WiFiSignal"] = WiFi.RSSI();

  char buffer[256];
  serializeJson(doc, buffer);

  if (mqttClient.publish(TOPIC_STATUS, buffer)) {
    Serial.println("Status published successfully");
  } else {
    Serial.println("Failed to publish status");
  }
}
