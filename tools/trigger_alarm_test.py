#!/usr/bin/env python3
"""
Test script to trigger alarm notifications
Sends high temperature values to trigger rules
"""

import paho.mqtt.client as mqtt
import json
import time
from datetime import datetime

# MQTT Configuration
MQTT_BROKER = "localhost"
MQTT_PORT = 1883
MQTT_USERNAME = "board"
MQTT_PASSWORD = __import__("os").environ.get("MQTT_BOARD_PASSWORD", "")  # board user; see mosquitto/config/board-password.txt
MQTT_TOPIC = "home/sensors/environment"

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print("✅ Connected to MQTT Broker!")
    else:
        print(f"❌ Failed to connect: {rc}")

def on_publish(client, userdata, mid):
    print(f"📤 Message published (mid: {mid})")

def main():
    print("=" * 60)
    print("🚨 IoTendra Alarm Trigger Test")
    print("=" * 60)
    
    client = mqtt.Client(client_id="Alarm_Test")
    client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)
    client.on_connect = on_connect
    client.on_publish = on_publish
    
    try:
        print(f"🔌 Connecting to {MQTT_BROKER}:{MQTT_PORT}...")
        client.connect(MQTT_BROKER, MQTT_PORT, 60)
        client.loop_start()
        time.sleep(1)  # Wait for connection
        
        # Send HIGH temperature values to trigger the alarm
        test_values = [
            {"DeviceName": "BME280-Living-Room", "temperature": 30.0, "humidity": 55.0},
            {"DeviceName": "BME280-Bedroom", "temperature": 28.0, "humidity": 60.0},
        ]
        
        print("\n📊 Sending HIGH temperature values to trigger alarms...\n")
        
        for data in test_values:
            data["timestamp"] = datetime.now().isoformat()
            payload = json.dumps(data)
            
            print(f"🌡️  Device: {data['DeviceName']}")
            print(f"   Temperature: {data['temperature']}°C (HIGH!)")
            print(f"   Humidity: {data['humidity']}%")
            print(f"   Topic: {MQTT_TOPIC}")
            
            client.publish(MQTT_TOPIC, payload, qos=1)
            time.sleep(1)
            print()
        
        print("✅ High values sent! Check backend logs for 🔥 ALARM! messages")
        print("   Also check the frontend for notifications")
        
        time.sleep(2)  # Wait for messages to be delivered
        
    except Exception as e:
        print(f"❌ Error: {e}")
    finally:
        client.loop_stop()
        client.disconnect()
        print("\n👋 Disconnected")

if __name__ == "__main__":
    main()
