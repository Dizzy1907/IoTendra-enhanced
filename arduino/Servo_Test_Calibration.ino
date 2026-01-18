/*
 * Servo Calibration & Test Sketch
 * 
 * Use this to verify the exact speed and time needed for a 90-degree rotation.
 * 
 * 1. Upload this sketch.
 * 2. Open Serial Monitor (115200 baud).
 * 3. Follow the sequence: Open (800ms) -> Stop (2s) -> Close (800ms) -> Stop (2s).
 */

#include <ESP32Servo.h>

#define SERVO_PIN 13

// VALUES TO TEST
#define TEST_SPEED_OPEN 100
#define TEST_SPEED_CLOSE 80
#define TEST_STOP_POINT 90
#define TEST_DURATION 800

Servo myServo;

void setup() {
  Serial.begin(115200);
  Serial.println("\n--- Servo Calibration Test ---");
  Serial.println("Pin: 13");
  Serial.print("Testing Speed: "); Serial.println(TEST_SPEED_OPEN);
  Serial.print("Testing Duration: "); Serial.println(TEST_DURATION);
}

void loop() {
  Serial.println("\n--- STARTING SEQUENCE ---");

  // 1. OPEN
  Serial.println("1. Opening (Speed 100)...");
  myServo.attach(SERVO_PIN);
  myServo.write(TEST_SPEED_OPEN);
  delay(TEST_DURATION);
  
  // 2. STOP
  Serial.println("2. Stopping (Detach)...");
  myServo.write(TEST_STOP_POINT);
  delay(100); // Give it a moment to reach stop
  myServo.detach();
  
  Serial.println("   Waiting 3 seconds...");
  delay(3000);

  // 3. CLOSE
  Serial.println("3. Closing (Speed 80)...");
  myServo.attach(SERVO_PIN);
  myServo.write(TEST_SPEED_CLOSE);
  delay(TEST_DURATION);

  // 4. STOP
  Serial.println("4. Stopping (Detach)...");
  myServo.write(TEST_STOP_POINT);
  delay(100);
  myServo.detach();

  Serial.println("   Waiting 5 seconds before next sequence...");
  delay(5000);
}
