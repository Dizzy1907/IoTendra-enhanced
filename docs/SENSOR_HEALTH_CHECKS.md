# Sensor Health Check System

Automatic monitoring of sensor status and data quality.

## Default Health Check Rules

Every device automatically gets two health check rules:

### 1. Offline Detection
- **Trigger**: No data received for 5 minutes
- **Action**: Alert system that sensor is offline
- **Cooldown**: 5 minutes (alert every 5 minutes if still offline)

```csharp
var rule = AutomationRule.CreateHealthCheckRule("TemperatureSensor", maxInactiveMinutes: 5);
// Condition: "NoData > 5"
// Action: "sensor_offline"
```

### 2. Anomaly Detection
- **Trigger**: Sensor value outside normal range
- **Action**: Alert system of anomalous reading
- **Cooldown**: 10 minutes

```csharp
var rule = AutomationRule.CreateAnomalyDetectionRule("TemperatureSensor", minValue: -50, maxValue: 150);
// Condition: "Value < -50 OR Value > 150"
// Action: "sensor_anomaly"
```

## Sensor Value Ranges

Default ranges for anomaly detection:

| Sensor Type | Min | Max | Unit |
|------------|-----|-----|------|
| Temperature | -50 | 150 | °C |
| Humidity | 0 | 100 | % |
| Light | 0 | 100000 | lux |
| Motion | 0 | 1 | binary |
| Pressure | 300 | 1100 | hPa |
| CO2 | 0 | 5000 | ppm |
| Smoke | 0 | 1000 | ppm |

## Usage

### Generate Default Rules for a Device

```csharp
var healthCheckService = new SensorHealthCheckService();
var device = new Device { Name = "BedroomTemp", Type = "Temperature" };

var defaultRules = healthCheckService.GenerateDefaultHealthRules(device);
// Returns 2 rules: offline detection + anomaly detection
```

### Check Sensor Health

```csharp
var lastReading = DateTime.UtcNow.AddMinutes(-3);
bool isHealthy = healthCheckService.IsSensorHealthy(device, lastReading);
// Returns true (within 5 minute threshold)

var lastReading2 = DateTime.UtcNow.AddMinutes(-6);
bool isHealthy2 = healthCheckService.IsSensorHealthy(device, lastReading2);
// Returns false (exceeds 5 minute threshold)
```

### Detect Anomalies

```csharp
bool isAnomaly = healthCheckService.IsValueAnomaly(value: 200, minValue: -50, maxValue: 150);
// Returns true (200°C is outside range)
```

## System Rules

Health check rules are marked as `IsSystemRule = true`:
- Cannot be manually deleted
- Automatically recreated if removed
- Always enabled by default
- Managed by the system

## Integration with Rule Engine

Health check rules work with the RuleEngineService:

```csharp
var ruleEngine = new RuleEngineService();
var rule = AutomationRule.CreateHealthCheckRule("TempSensor");

// Evaluate condition
bool shouldAlert = ruleEngine.EvaluateCondition(
    condition: "NoData > 5",
    sensorValue: 0,
    logic: ConditionLogic.And
);

// Parse alert parameters
var parameters = ruleEngine.ParseActionParameters(rule.ActionParameters);
// Returns: { "deviceName": "TempSensor", "maxInactiveMinutes": 5 }
```

## Custom Health Check Rules

Create custom health checks for specific requirements:

```csharp
// High temperature alert
var highTempRule = new AutomationRule(
    name: "High Temperature Alert",
    triggerDevice: "TemperatureSensor",
    condition: "Value > 40",
    actionDevice: "SystemAlert",
    action: "high_temperature"
);
highTempRule.Type = RuleType.HealthCheck;
highTempRule.ActionParameters = "{\"threshold\": 40, \"severity\": \"high\"}";
highTempRule.CooldownSeconds = 600;

// Low humidity alert
var lowHumidityRule = new AutomationRule(
    name: "Low Humidity Alert",
    triggerDevice: "HumiditySensor",
    condition: "Value < 30",
    actionDevice: "SystemAlert",
    action: "low_humidity"
);
lowHumidityRule.Type = RuleType.HealthCheck;
lowHumidityRule.ActionParameters = "{\"threshold\": 30, \"severity\": \"medium\"}";
lowHumidityRule.CooldownSeconds = 900;
```

## Alert Actions

When a health check rule triggers:

| Action | Description | Severity |
|--------|-------------|----------|
| `sensor_offline` | Sensor hasn't sent data | Critical |
| `sensor_anomaly` | Value outside normal range | High |
| `high_temperature` | Temperature exceeds threshold | High |
| `low_humidity` | Humidity below threshold | Medium |
| `sensor_error` | Sensor malfunction detected | Critical |

## Monitoring Dashboard

Track sensor health in the dashboard:
- Last reading timestamp
- Time since last reading
- Current value vs. normal range
- Active health alerts
- Rule execution history
