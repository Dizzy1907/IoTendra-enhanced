# Automation Rule Examples

## 1. Sensor-Based Rules

### Temperature Control
```csharp
var rule = new AutomationRule(
    name: "Auto AC Control",
    triggerDevice: "TemperatureSensor",
    condition: "Value > 28",
    actionDevice: "AirConditioner",
    action: "turn_on"
);
rule.Update(
    name: "Auto AC Control",
    triggerDevice: "TemperatureSensor",
    condition: "Value > 28",
    actionDevice: "AirConditioner",
    action: "set_temperature",
    actionParameters: "{\"temperature\": 22}",
    cooldownSeconds: 300
);
```

### Multi-Condition Rule (AND Logic)
```csharp
var rule = new AutomationRule(
    name: "Smart Dehumidifier",
    triggerDevice: "HumiditySensor",
    condition: "Value > 70 AND Value < 90",
    actionDevice: "Dehumidifier",
    action: "turn_on"
);
rule.Update(
    name: "Smart Dehumidifier",
    triggerDevice: "HumiditySensor",
    condition: "Value > 70 AND Value < 90",
    actionDevice: "Dehumidifier",
    action: "turn_on",
    conditionLogic: ConditionLogic.And,
    cooldownSeconds: 600
);
```

### Light Automation
```csharp
var rule = new AutomationRule(
    name: "Auto Lights",
    triggerDevice: "LightSensor",
    condition: "Value < 250",
    actionDevice: "ParentBedroomLight",
    action: "set_brightness"
);
rule.Update(
    name: "Auto Lights",
    triggerDevice: "LightSensor",
    condition: "Value < 250",
    actionDevice: "ParentBedroomLight",
    action: "set_brightness",
    actionParameters: "{\"brightness\": 80, \"color\": \"warm\"}",
    cooldownSeconds: 60
);
```

## 2. Time-Based Rules

### Morning Routine (7 AM Daily)
```csharp
var rule = new AutomationRule(
    name: "Morning Routine",
    triggerDevice: "Schedule",
    condition: "Daily",
    actionDevice: "ParentBedroomLight",
    action: "turn_on"
);
rule.SetTimeBasedTrigger("0 7 * * *"); // 7 AM every day
rule.Update(
    name: "Morning Routine",
    triggerDevice: "Schedule",
    condition: "Daily",
    actionDevice: "ParentBedroomLight",
    action: "set_brightness",
    actionParameters: "{\"brightness\": 100}"
);
```

### Evening Routine (6 PM Weekdays)
```csharp
var rule = new AutomationRule(
    name: "Evening Routine",
    triggerDevice: "Schedule",
    condition: "Weekdays",
    actionDevice: "KitchenLight",
    action: "turn_on"
);
rule.SetTimeBasedTrigger("0 18 * * 1-5"); // 6 PM Monday-Friday
```

### Night Mode (10 PM Daily)
```csharp
var rule = new AutomationRule(
    name: "Night Mode",
    triggerDevice: "Schedule",
    condition: "Daily",
    actionDevice: "AllLights",
    action: "turn_off"
);
rule.SetTimeBasedTrigger("0 22 * * *"); // 10 PM every day
```

## 3. Scene-Based Rules

### Movie Mode
```csharp
var rule = new AutomationRule(
    name: "Movie Mode Lights",
    triggerDevice: "MovieMode",
    condition: "Scene Activated",
    actionDevice: "KitchenLight",
    action: "set_brightness"
);
rule.SetSceneTrigger("MovieMode");
rule.Update(
    name: "Movie Mode Lights",
    triggerDevice: "MovieMode",
    condition: "Scene Activated",
    actionDevice: "KitchenLight",
    action: "set_brightness",
    actionParameters: "{\"brightness\": 10, \"color\": \"red\"}"
);
```

### Party Mode
```csharp
var rule = new AutomationRule(
    name: "Party Mode",
    triggerDevice: "PartyMode",
    condition: "Scene Activated",
    actionDevice: "AllLights",
    action: "set_brightness"
);
rule.SetSceneTrigger("PartyMode");
rule.Update(
    name: "Party Mode",
    triggerDevice: "PartyMode",
    condition: "Scene Activated",
    actionDevice: "AllLights",
    action: "set_brightness",
    actionParameters: "{\"brightness\": 100, \"effect\": \"strobe\"}"
);
```

## 4. Safety Rules

### Smoke Detection
```csharp
var rule = new AutomationRule(
    name: "Smoke Alert",
    triggerDevice: "SmokeDetector",
    condition: "Value > 0",
    actionDevice: "Alarm",
    action: "trigger"
);
rule.Update(
    name: "Smoke Alert",
    triggerDevice: "SmokeDetector",
    condition: "Value > 0",
    actionDevice: "Alarm",
    action: "trigger",
    cooldownSeconds: 0 // No cooldown for safety
);
```

### Door Lock on Away Mode
```csharp
var rule = new AutomationRule(
    name: "Away Mode Lock",
    triggerDevice: "AwayMode",
    condition: "Activated",
    actionDevice: "FrontDoorLock",
    action: "lock"
);
rule.Update(
    name: "Away Mode Lock",
    triggerDevice: "AwayMode",
    condition: "Activated",
    actionDevice: "FrontDoorLock",
    action: "lock",
    cooldownSeconds: 0
);
```

## 5. Energy Optimization Rules

### Motion-Based Lights
```csharp
var rule = new AutomationRule(
    name: "Motion Lights",
    triggerDevice: "MotionSensor",
    condition: "Value > 0",
    actionDevice: "HallLight",
    action: "turn_on"
);
rule.Update(
    name: "Motion Lights",
    triggerDevice: "MotionSensor",
    condition: "Value > 0",
    actionDevice: "HallLight",
    action: "turn_on",
    cooldownSeconds: 1800 // 30 minutes
);
```

### Auto-Off After Inactivity
```csharp
var rule = new AutomationRule(
    name: "Auto Off Lights",
    triggerDevice: "MotionSensor",
    condition: "Value == 0",
    actionDevice: "AllLights",
    action: "turn_off"
);
rule.Update(
    name: "Auto Off Lights",
    triggerDevice: "MotionSensor",
    condition: "Value == 0",
    actionDevice: "AllLights",
    action: "turn_off",
    cooldownSeconds: 1800 // 30 minutes
);
```

## 6. Complex Multi-Condition Rules

### Smart Heating (OR Logic)
```csharp
var rule = new AutomationRule(
    name: "Smart Heating",
    triggerDevice: "TemperatureSensor",
    condition: "Value < 18 OR Value > 30",
    actionDevice: "Thermostat",
    action: "adjust"
);
rule.Update(
    name: "Smart Heating",
    triggerDevice: "TemperatureSensor",
    condition: "Value < 18 OR Value > 30",
    actionDevice: "Thermostat",
    action: "adjust",
    actionParameters: "{\"mode\": \"auto\"}",
    conditionLogic: ConditionLogic.Or,
    cooldownSeconds: 300
);
```

## Cron Expression Format
```
┌───────────── minute (0 - 59)
│ ┌───────────── hour (0 - 23)
│ │ ┌───────────── day of month (1 - 31)
│ │ │ ┌───────────── month (1 - 12)
│ │ │ │ ┌───────────── day of week (0 - 6) (Sunday to Saturday)
│ │ │ │ │
│ │ │ │ │
* * * * *

Examples:
0 7 * * *     = 7:00 AM every day
0 18 * * 1-5  = 6:00 PM Monday-Friday
0 22 * * *    = 10:00 PM every day
*/15 * * * *  = Every 15 minutes
0 */2 * * *   = Every 2 hours
```

## Action Parameters Examples

### Brightness Control
```json
{
  "brightness": 80,
  "color": "warm"
}
```

### Temperature Control
```json
{
  "temperature": 22,
  "mode": "cool"
}
```

### Light Effects
```json
{
  "brightness": 100,
  "effect": "strobe",
  "color": "red"
}
```

### Lock Control
```json
{
  "action": "lock",
  "notification": true
}
```
