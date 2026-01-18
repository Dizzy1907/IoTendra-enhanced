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
#define STOP_POINT 90

Servo myServo;

int testSpeed = 100;    // Default Speed (0-180)
int testDuration = 800; // Default Duration in ms
String inputString = "";

void printStatus() {
  Serial.println("\n--- Servo Test (0-180 Scale) ---");
  Serial.print("Target Speed: "); Serial.println(testSpeed);
  Serial.print("Duration: "); Serial.print(testDuration); Serial.println(" ms");
  Serial.println("\nCommands:");
  Serial.println("  SPEED <0-180>    : Set speed (90 is stop)");
  Serial.println("  TIME <ms>        : Set duration");
  Serial.println("  CW               : Preset for CW (100)");
  Serial.println("  CCW              : Preset for CCW (80)");
  Serial.println("  GO               : Execute test");
  Serial.println("  STOP             : Immediate Stop/Detach");
}

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n--- Interactive Servo Test (Legacy Mode) ---");
  printStatus();
}

void runTest() {
  Serial.print("Executing: Speed "); Serial.print(testSpeed);
  Serial.print(" for "); Serial.print(testDuration); Serial.println("ms...");
  
  myServo.attach(SERVO_PIN);
  myServo.write(testSpeed);
  delay(testDuration);
  
  myServo.write(STOP_POINT);
  delay(100);
  myServo.detach();
  
  Serial.println("Done. Servo Detached.");
}

void loop() {
  while (Serial.available()) {
    char inChar = (char)Serial.read();
    if (inChar == '\n' || inChar == '\r') {
      if (inputString.length() > 0) {
        inputString.toUpperCase();
        inputString.trim();
        
        if (inputString.startsWith("SPEED ")) {
          testSpeed = inputString.substring(6).toInt();
          Serial.print("Speed set to: "); Serial.println(testSpeed);
        } 
        else if (inputString.startsWith("TIME ")) {
          testDuration = inputString.substring(5).toInt();
          Serial.print("Duration set to: "); Serial.print(testDuration); Serial.println("ms");
        }
        else if (inputString == "CW") {
          testSpeed = 100;
          Serial.println("Set to CW (100)");
        }
        else if (inputString == "CCW") {
          testSpeed = 80;
          Serial.println("Set to CCW (80)");
        }
        else if (inputString == "GO") {
          runTest();
        }
        else if (inputString == "STOP") {
          myServo.write(STOP_POINT);
          myServo.detach();
          Serial.println("Emergency Stop/Detach");
        }
        else if (inputString == "HELP" || inputString == "?") {
          printStatus();
        }
        else {
          Serial.print("Unknown Command: "); Serial.println(inputString);
        }
        inputString = "";
      }
    } else {
      inputString += inChar;
    }
  }
}
