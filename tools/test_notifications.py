#!/usr/bin/env python3
"""
IoTendra Notification Test
Simulates alarm sensors to test notifications
"""

import paho.mqtt.client as mqtt
import json
import time

MQTT_BROKER = "localhost"
MQTT_PORT = 1883

def publish_test(topic, payload):
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION1)
    client.username_pw_set("board", __import__("os").environ.get("MQTT_BOARD_PASSWORD", ""))  # Mosquitto requires auth
    
    try:
        client.connect(MQTT_BROKER, MQTT_PORT, 60)
        client.loop_start()
        time.sleep(0.5)
        
        print(f"📤 Publishing to {topic}")
        print(f"   Payload: {payload}")
        
        result = client.publish(topic, json.dumps(payload))
        time.sleep(1)
        
        client.loop_stop()
        client.disconnect()
        
        if result.rc == 0:
            print("✅ Published successfully!\n")
        else:
            print(f"❌ Failed with code {result.rc}\n")
    except Exception as e:
        print(f"❌ Error: {e}\n")

print("=" * 60)
print("🔔 IoTendra Notification Test")
print("=" * 60)
print("\nSelect test scenario:\n")
print("1. Water Leak Alert")
print("2. Motion Detection")
print("3. Smoke Alert")
print("4. High CO2 Alert")
print("5. All Alerts (sequence)")

choice = input("\nEnter choice (1-5): ").strip()

if choice == "1":
    publish_test("home/sensors/waterleak", {"DeviceName": "Garage Water Sensor", "WaterLeak": True})
    
elif choice == "2":
    publish_test("home/sensors/motion", {"DeviceName": "Garage Motion Sensor", "motion": 1})
    
elif choice == "3":
    publish_test("home/sensors/smoke", {"DeviceName": "Kitchen Smoke Sensor", "smoke": 1})
    
elif choice == "4":
    publish_test("home/sensors/co2smoke", {"DeviceName": "Kitchen CO2 Sensor", "co2": 1500})
    
elif choice == "5":
    print("\n🚨 Triggering all alerts...\n")
    publish_test("home/sensors/waterleak", {"DeviceName": "Garage Water Sensor", "WaterLeak": True})
    time.sleep(2)
    publish_test("home/sensors/motion", {"DeviceName": "Garage Motion Sensor", "motion": 1})
    time.sleep(2)
    publish_test("home/sensors/smoke", {"DeviceName": "Kitchen Smoke Sensor", "smoke": 1})
    time.sleep(2)
    publish_test("home/sensors/co2smoke", {"DeviceName": "Kitchen CO2 Sensor", "co2": 1500})
    
else:
    print("❌ Invalid choice")

print("✅ Test complete!")
