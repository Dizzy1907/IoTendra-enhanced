# IoTendra Complete Wiring Diagram

## Components Overview

### Sensors (Input)
| Sensor | Module | GPIO Pin | MQTT Topic |
|--------|--------|----------|------------|
| Temperature & Humidity | DHT22 | GPIO 4 | `home/sensors/dht22` |
| Motion | PIR HC-SR501 | GPIO 27 | `home/sensors/motion` |
| Smoke/Gas | MQ-2 | GPIO 34 (ADC) | `home/sensors/smoke` |
| Water Leak | Water Sensor | GPIO 35 (ADC) | `home/sensors/water` |
| Distance | HC-SR04 | GPIO 32, 33 | `home/sensors/distance` |
| Light Level | LDR | GPIO 36 (ADC) | `home/sensors/light` |

### Actuators (Output)
| Actuator | Module | GPIO Pin | MQTT Topic |
|----------|--------|----------|------------|
| Door (Servo) | SG90 | GPIO 13 | `home/commands/hall/door/1` |
| Night Light (LED) | LED | GPIO 12 | `home/commands/parent_bedroom/light/3` |
| Alert (Buzzer) | Active Buzzer | GPIO 14 | `home/alerts/buzzer` |

---

## Complete Wiring Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              BREADBOARD POWER MODULE                             │
│                                    (5V / 3.3V)                                   │
├─────────────────────────────────────────────────────────────────────────────────┤
│  5V Rail  ─────────┬──────────────────────┬────────────────────────────────────│
│                    │                      │                                     │
│                    │                Servo VCC (Red)                             │
│                    │                      │                                     │
│                    │              HC-SR04 VCC                                   │
│                    │                      │                                     │
│                    └──────── DHT22 VCC ───┘                                     │
│                                                                                  │
│ 3.3V Rail ─────────┬──────────────────────┬────────────────────────────────────│
│                    │                      │                                     │
│                    │              PIR VCC                                       │
│                    │                      │                                     │
│                    │              MQ-2 VCC                                      │
│                    │                      │                                     │
│                    │           Water Sensor VCC                                 │
│                    │                      │                                     │
│                    └──────── LDR Circuit ─┘                                     │
│                                                                                  │
│  GND Rail ─────────┴──────── ALL GND CONNECTIONS ───────────────────────────────│
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                                    ESP32                                         │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  ┌─────────────┐                                         ┌─────────────┐        │
│  │             │                                         │             │        │
│  │    3V3  ────┼─── (Connect to 3.3V sensors)            │             │        │
│  │             │                                         │             │        │
│  │    GND  ────┼─── (Common Ground) ─────────────────────┼── GND       │        │
│  │             │                                         │             │        │
│  │  GPIO 4 ────┼─── DHT22 Data                           │             │        │
│  │             │                                         │             │        │
│  │ GPIO 12 ────┼─── [220Ω] ─── LED (+)                   │             │        │
│  │             │                                         │             │        │
│  │ GPIO 13 ────┼─── Servo Signal (Orange)                │             │        │
│  │             │                                         │             │        │
│  │ GPIO 14 ────┼─── Buzzer (+)                           │             │        │
│  │             │                                         │             │        │
│  │ GPIO 27 ────┼─── PIR OUT                              │             │        │
│  │             │                                         │             │        │
│  │ GPIO 32 ────┼─── HC-SR04 TRIG                         │             │        │
│  │             │                                         │             │        │
│  │ GPIO 33 ────┼─── HC-SR04 ECHO (with voltage divider)  │             │        │
│  │             │                                         │             │        │
│  │ GPIO 34 ────┼─── MQ-2 AO (Analog Out)                 │             │        │
│  │             │                                         │             │        │
│  │ GPIO 35 ────┼─── Water Sensor AO                      │             │        │
│  │             │                                         │             │        │
│  │ GPIO 36 ────┼─── LDR (with voltage divider)           │             │        │
│  │             │                                         │             │        │
│  │    VIN  ────┼─── 5V Power (from USB or external)      │             │        │
│  │             │                                         │             │        │
│  └─────────────┘                                         └─────────────┘        │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## Detailed Wiring for Each Component

### 1. DHT22 (Temperature & Humidity Sensor)

```
DHT22 Pinout:
┌─────────┐
│  ┌───┐  │
│  │   │  │
│  └───┘  │
│ 1 2 3 4 │
└─────────┘
  │ │ │ │
  │ │ │ └── GND
  │ │ └──── NC (Not Connected)
  │ └────── DATA → GPIO 4 (with 10kΩ pull-up to 3.3V)
  └──────── VCC → 3.3V or 5V

Wiring:
DHT22 VCC  ────────────────── 3.3V (or 5V)
DHT22 DATA ────┬───────────── GPIO 4
               │
              [10kΩ]
               │
               └───────────── 3.3V (Pull-up resistor)
DHT22 GND  ────────────────── GND
```

### 2. PIR Motion Sensor (HC-SR501)

```
PIR Pinout:
┌─────────────┐
│  ┌───────┐  │
│  │ Fresnel│  │
│  │  Lens  │  │
│  └───────┘  │
│             │
│  VCC OUT GND│
└──┬───┬───┬──┘
   │   │   │
   │   │   └── GND ──────── GND
   │   └────── OUT ──────── GPIO 27
   └────────── VCC ──────── 3.3V (or 5V)

Note: Adjust sensitivity and delay with onboard potentiometers
```

### 3. MQ-2 Smoke/Gas Sensor

```
MQ-2 Pinout:
┌─────────────┐
│    ┌───┐    │
│    │ ● │    │  ← Sensor element
│    └───┘    │
│ VCC GND DO AO│
└──┬───┬──┬──┬─┘
   │   │  │  │
   │   │  │  └── AO (Analog) ──── GPIO 34
   │   │  └───── DO (Digital) ─── (Optional - GPIO 26)
   │   └──────── GND ──────────── GND
   └──────────── VCC ──────────── 5V (needs 5V for heater!)

⚠️ Important:
- MQ-2 needs 5V for the internal heater
- Preheat for 24-48 hours for accurate readings
- AO output is 0-5V, but ESP32 ADC is 0-3.3V safe
```

### 4. Water Leak Sensor

```
Water Sensor Pinout:
┌─────────────┐
│  ═══════════│  ← Sensing traces
│  ═══════════│
│             │
│  VCC GND AO │
└──┬───┬───┬──┘
   │   │   │
   │   │   └── AO ──────── GPIO 35
   │   └────── GND ─────── GND
   └────────── VCC ─────── 3.3V

Note: Higher value = more water detected
```

### 5. HC-SR04 Ultrasonic Distance Sensor

```
HC-SR04 Pinout:
┌─────────────────┐
│  ┌───┐   ┌───┐  │
│  │ T │   │ R │  │  ← Transmitter & Receiver
│  └───┘   └───┘  │
│ VCC TRIG ECHO GND│
└──┬───┬────┬───┬──┘
   │   │    │   │
   │   │    │   └── GND ──────── GND
   │   │    │
   │   │    └────── ECHO ─────── Voltage Divider → GPIO 33
   │   │
   │   └─────────── TRIG ─────── GPIO 32
   │
   └─────────────── VCC ──────── 5V

⚠️ ECHO Voltage Divider (5V → 3.3V):
ECHO ────┬────[1kΩ]────┬──── GPIO 33
         │             │
        [2kΩ]          │
         │             │
        GND           GND
```

### 6. LDR (Light Dependent Resistor) with Voltage Divider

```
LDR Circuit:
3.3V ────[10kΩ]────┬──── GPIO 36 (ADC)
                   │
                 [LDR]
                   │
                  GND

Note:
- More light = lower LDR resistance = higher voltage at GPIO 36
- Adjust 10kΩ resistor based on your LDR's range
```

### 7. SG90 Servo Motor (Door Control)

```
Servo Pinout:
┌──────────┐
│  ┌────┐  │
│  │Motor│  │
│  └────┘  │
│   ┌┴┴┴┐  │
└───┤   ├──┘
    │ │ │
    │ │ └── Signal (Orange/Yellow) ──── GPIO 13
    │ └──── VCC (Red) ────────────────── 5V (External!)
    └────── GND (Brown/Black) ────────── GND (Common)

⚠️ Important:
- MUST use external 5V power (breadboard power module)
- DO NOT power from ESP32 3.3V - will not work
- DO NOT power from ESP32 5V/VIN - may reset ESP32
- GND must be shared between ESP32 and power module
```

### 8. LED (Night Light)

```
LED Circuit:
GPIO 12 ────[220Ω]────┬──── LED Anode (+) (longer leg)
                      │
                      └──── LED Cathode (-) → GND

Resistor Calculation:
- ESP32 GPIO: 3.3V
- LED Forward Voltage: ~2V (red), ~2.2V (green), ~3V (blue/white)
- Target Current: 10-20mA
- R = (3.3V - 2V) / 0.015A ≈ 87Ω → Use 220Ω for safety
```

### 9. Active Buzzer (Alert)

```
Buzzer Wiring:
GPIO 14 ──────────── Buzzer (+) (usually marked)
                     │
                     └──── Buzzer (-) → GND

Note:
- Active buzzer has built-in oscillator (makes sound when powered)
- Passive buzzer needs PWM signal (more complex)
- Check polarity! Some buzzers are polarized
```

---

## Complete GPIO Pin Summary

| GPIO | Function | Component | Direction |
|------|----------|-----------|-----------|
| 4 | Digital | DHT22 Data | Input |
| 12 | Digital | LED | Output |
| 13 | PWM | Servo | Output |
| 14 | Digital | Buzzer | Output |
| 27 | Digital | PIR Motion | Input |
| 32 | Digital | HC-SR04 TRIG | Output |
| 33 | Digital | HC-SR04 ECHO | Input |
| 34 | ADC | MQ-2 Smoke | Input |
| 35 | ADC | Water Sensor | Input |
| 36 | ADC | LDR Light | Input |

---

## Power Requirements

| Component | Voltage | Current | Power Source |
|-----------|---------|---------|--------------|
| ESP32 | 3.3V (internal) | ~240mA | USB or VIN |
| DHT22 | 3.3V-5V | ~2.5mA | ESP32 3.3V |
| PIR HC-SR501 | 5V-20V | ~65mA | 5V Rail |
| MQ-2 | 5V | ~150mA | 5V Rail (external) |
| HC-SR04 | 5V | ~15mA | 5V Rail |
| Water Sensor | 3.3V | ~20mA | ESP32 3.3V |
| LDR | 3.3V | <1mA | ESP32 3.3V |
| SG90 Servo | 5V | ~250mA (stall) | 5V Rail (external!) |
| LED | 3.3V | ~15mA | ESP32 GPIO |
| Active Buzzer | 3.3V-5V | ~30mA | ESP32 GPIO |

**Total 5V Current: ~500mA**
- Use breadboard power module with at least 700mA capacity
- Or use a good quality 5V 2A USB power adapter

---

## Shopping List

### Essential Components
| Component | Quantity | Notes |
|-----------|----------|-------|
| ESP32 DevKit | 1 | 30-pin or 38-pin |
| Breadboard | 1-2 | Full size (830 points) recommended |
| Breadboard Power Module | 1 | MB102 with 5V/3.3V output |
| Jumper Wires | 40+ | Male-to-male and male-to-female |
| USB Cable | 1 | Micro USB for ESP32 |

### Sensors
| Component | Quantity | Price Range |
|-----------|----------|-------------|
| DHT22 | 1 | $3-5 |
| PIR HC-SR501 | 1 | $1-2 |
| MQ-2 Gas Sensor | 1 | $2-3 |
| Water Leak Sensor | 1 | $1-2 |
| HC-SR04 Ultrasonic | 1 | $1-2 |
| LDR (Photoresistor) | 1 | $0.50 |

### Actuators
| Component | Quantity | Price Range |
|-----------|----------|-------------|
| SG90 Micro Servo | 1 | $2-3 |
| LED (any color) | 1 | $0.10 |
| Active Buzzer (5V) | 1 | $0.50 |

### Resistors
| Value | Quantity | Purpose |
|-------|----------|---------|
| 220Ω | 1 | LED current limiting |
| 1kΩ | 1 | HC-SR04 voltage divider |
| 2kΩ | 1 | HC-SR04 voltage divider |
| 10kΩ | 2 | DHT22 pull-up, LDR voltage divider |

---

## Safety Notes

1. **Double-check polarity** before powering on
2. **Never connect 5V directly to ESP32 GPIO** - use voltage dividers
3. **Use external power for servo** - don't rely on ESP32
4. **MQ-2 needs preheat time** - first readings will be inaccurate
5. **Ground must be shared** between ESP32 and external power
6. **Disconnect power** before making wiring changes

---

## Troubleshooting

| Problem | Possible Cause | Solution |
|---------|----------------|----------|
| ESP32 keeps resetting | Servo drawing too much current | Use external 5V power for servo |
| DHT22 returns NaN | Missing pull-up resistor | Add 10kΩ between DATA and VCC |
| MQ-2 always high | Needs preheat | Wait 24-48 hours for burn-in |
| HC-SR04 wrong distance | 5V on ECHO pin | Add voltage divider |
| PIR always triggered | Sensitivity too high | Adjust potentiometer |
| LED dim | Wrong resistor value | Use 220Ω or lower |
