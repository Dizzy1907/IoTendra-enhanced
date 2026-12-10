#!/usr/bin/env python3
"""
IoTendra Sensor Simulator
Simulates temperature and humidity sensors sending data via MQTT
"""

import paho.mqtt.client as mqtt
import json
import time
import random
from datetime import datetime

# MQTT Configuration (matching appsettings.Development.json)
MQTT_BROKER = "localhost"
MQTT_PORT = 1883
MQTT_USERNAME = "board"
import os
MQTT_PASSWORD = os.environ.get("MQTT_BOARD_PASSWORD", "")  # from mosquitto/config/board-password.txt
MQTT_TOPIC_BASE = "home/sensors"

# Sensor Configuration
SENSORS = [
    {
        "name": "BME280-Living-Room",
        "type": "environment",
        "base_temp": 22.0,      # Base temperature in °C
        "base_humidity": 45.0,  # Base humidity in %
        "temp_variance": 2.0,   # Temperature variance
        "humidity_variance": 5.0 # Humidity variance
    },
    {
        "name": "BME280-Bedroom",
        "type": "environment",
        "base_temp": 20.0,
        "base_humidity": 50.0,
        "temp_variance": 1.5,
        "humidity_variance": 4.0
    }
]

class SensorSimulator:
    def __init__(self):
        self.client = mqtt.Client(client_id="IoTendra_Sensor_Simulator")
        self.client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)
        self.client.on_connect = self.on_connect
        self.client.on_disconnect = self.on_disconnect
        self.client.on_publish = self.on_publish
        self.connected = False
        
    def on_connect(self, client, userdata, flags, rc):
        if rc == 0:
            print("✅ Connected to MQTT Broker successfully!")
            self.connected = True
        else:
            print(f"❌ Failed to connect, return code {rc}")
            self.connected = False
    
    def on_disconnect(self, client, userdata, rc):
        print(f"⚠️  Disconnected from MQTT Broker (code: {rc})")
        self.connected = False
    
    def on_publish(self, client, userdata, mid):
        print(f"📤 Message published (mid: {mid})")
    
    def connect(self):
        """Connect to MQTT broker"""
        try:
            print(f"🔌 Connecting to MQTT broker at {MQTT_BROKER}:{MQTT_PORT}...")
            self.client.connect(MQTT_BROKER, MQTT_PORT, 60)
            self.client.loop_start()
            
            # Wait for connection
            timeout = 5
            start_time = time.time()
            while not self.connected and (time.time() - start_time) < timeout:
                time.sleep(0.1)
            
            if not self.connected:
                print("❌ Connection timeout!")
                return False
            
            return True
        except Exception as e:
            print(f"❌ Connection error: {e}")
            return False
    
    def generate_sensor_data(self, sensor_config):
        """Generate realistic sensor data with slight variations"""
        # Add random variation to simulate real sensor behavior
        temperature = sensor_config["base_temp"] + random.uniform(
            -sensor_config["temp_variance"], 
            sensor_config["temp_variance"]
        )
        
        humidity = sensor_config["base_humidity"] + random.uniform(
            -sensor_config["humidity_variance"], 
            sensor_config["humidity_variance"]
        )
        
        # Ensure humidity stays within valid range (0-100%)
        humidity = max(0, min(100, humidity))
        
        # Round to 2 decimal places
        temperature = round(temperature, 2)
        humidity = round(humidity, 2)
        
        return {
            "DeviceName": sensor_config["name"],
            "temperature": temperature,
            "humidity": humidity,
            "timestamp": datetime.now().isoformat()
        }
    
    def publish_sensor_data(self, sensor_config):
        """Publish sensor data to MQTT broker"""
        if not self.connected:
            print("⚠️  Not connected to broker, skipping publish")
            return False
        
        data = self.generate_sensor_data(sensor_config)
        topic = f"{MQTT_TOPIC_BASE}/{sensor_config['type']}"
        
        payload = json.dumps(data)
        
        print(f"\n📊 Sensor: {data['DeviceName']}")
        print(f"   🌡️  Temperature: {data['temperature']}°C")
        print(f"   💧 Humidity: {data['humidity']}%")
        print(f"   📍 Topic: {topic}")
        print(f"   📦 Payload: {payload}")
        
        result = self.client.publish(topic, payload, qos=1)
        
        if result.rc == mqtt.MQTT_ERR_SUCCESS:
            return True
        else:
            print(f"❌ Publish failed with code: {result.rc}")
            return False
    
    def run_continuous(self, interval=5):
        """Run continuous sensor simulation"""
        print(f"\n🚀 Starting continuous sensor simulation (interval: {interval}s)")
        print("Press Ctrl+C to stop\n")
        
        try:
            while True:
                for sensor in SENSORS:
                    self.publish_sensor_data(sensor)
                    time.sleep(0.5)  # Small delay between sensors
                
                print(f"\n⏳ Waiting {interval} seconds until next reading...")
                time.sleep(interval)
                
        except KeyboardInterrupt:
            print("\n\n🛑 Stopping sensor simulation...")
            self.disconnect()
    
    def run_single(self):
        """Send a single reading from all sensors"""
        print("\n📤 Sending single reading from all sensors...\n")
        
        for sensor in SENSORS:
            self.publish_sensor_data(sensor)
            time.sleep(0.5)
        
        print("\n✅ Single reading complete!")
        time.sleep(1)  # Wait for messages to be sent
        self.disconnect()
    
    def disconnect(self):
        """Disconnect from MQTT broker"""
        self.client.loop_stop()
        self.client.disconnect()
        print("👋 Disconnected from MQTT broker")

def main():
    print("=" * 60)
    print("🌡️  IoTendra Sensor Simulator")
    print("=" * 60)
    
    simulator = SensorSimulator()
    
    if not simulator.connect():
        print("❌ Failed to connect to MQTT broker. Is it running?")
        print("💡 Start Mosquitto with: mosquitto -c /path/to/mosquitto.conf")
        return
    
    print("\nSelect mode:")
    print("1. Single reading (send once and exit)")
    print("2. Continuous mode (send every 5 seconds)")
    print("3. Continuous mode (send every 10 seconds)")
    
    try:
        choice = input("\nEnter choice (1-3): ").strip()
        
        if choice == "1":
            simulator.run_single()
        elif choice == "2":
            simulator.run_continuous(interval=5)
        elif choice == "3":
            simulator.run_continuous(interval=10)
        else:
            print("❌ Invalid choice")
            simulator.disconnect()
    
    except KeyboardInterrupt:
        print("\n\n🛑 Interrupted by user")
        simulator.disconnect()

if __name__ == "__main__":
    main()
