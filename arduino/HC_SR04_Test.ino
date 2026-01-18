/*
 * HC-SR04 Ultrasonic Sensor Test
 * 
 * Wiring:
 * - VCC  → 5V
 * - GND  → GND
 * - TRIG → GPIO 32
 * - ECHO → GPIO 33 (ideally with voltage divider)
 */

#define TRIG_PIN 32
#define ECHO_PIN 33

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  
  Serial.println("=== HC-SR04 Sensor Test ===");
  Serial.println("Place an object 10-50cm away");
  delay(2000);
}

void loop() {
  // Send ultrasonic pulse
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  // Read echo
  long duration = pulseIn(ECHO_PIN, HIGH, 30000);  // 30ms timeout
  
  if (duration == 0) {
    Serial.println("❌ NO ECHO - Sensor might be broken or not wired correctly");
  } else {
    float distance = duration * 0.034 / 2;
    Serial.print("✓ Distance: ");
    Serial.print(distance);
    Serial.println(" cm");
  }
  
  delay(500);  // Test twice per second
}
