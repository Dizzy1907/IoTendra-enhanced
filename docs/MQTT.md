# MQTT and rules reference

## Topics

| Topic | Direction | Use |
|---|---|---|
| `home/sensors/...` | board to server | Sensor readings (any topic under it, usually `home/sensors/data`) |
| `home/commands/<address>` | server to board | Switch a device |
| `home/status/<address>` | board to server | Report a device's state |
| `home/alerts/buzzer` | server to board | `{"Alert": true}` starts the buzzer, `{"Alert": false}` stops it |

Boards connect as the `board` user. It may write readings and states, and read commands and alerts.

## Sensor readings

```json
{ "DeviceName": "Living Room Temp", "temperature": 23.5, "humidity": 55 }
```

`DeviceName` is required. One message may carry several values. Keys are not case-sensitive.

| Sensor | Key and example | Notes |
|---|---|---|
| Temperature | `"temperature": 23.5` | |
| Humidity | `"humidity": 65` | |
| Motion | `"motion": true` | |
| Smoke | `"Smoke": 1` | Any value above 0 means detected |
| Water leak | `"WaterLeak": 1` | Any value above 0 means detected |
| Light level | `"lightAnalog": 420` | |
| CO2 | `"CO2": 450` | |
| Door | `"Door": true` | |
| Curtain | `"Curtain": 40`, `"open"` or `"closed"` | Position in percent |
| Distance | `"distance": 120.5` | In cm; negative values are ignored |

**Add each sensor in the app first**, with the same name the board sends. Messages with other names are ignored. The Add device screen lists names it has heard but does not know.

Try it, after adding a sensor named `test-sensor` (PowerShell):

```powershell
docker exec mqtt_broker mosquitto_pub -u board -P BOARD_PASSWORD -t home/sensors/data -m '{\"DeviceName\":\"test-sensor\",\"temperature\":25.5}'
```

## Smoke and water leak alarms

These always raise an alarm (popup, notification list, buzzer, and email or text by each person's settings). No rule is needed, and rules cannot silence the buzzer: a person does, with **Clear all** in notifications.

- Send `1` every 30 seconds while detected, and `0` every 30 seconds or so while clear. Home treats a reading older than 10 minutes as unknown.
- While `1` keeps arriving, the popup and buzzer repeat every 5 minutes. Email and text go out for a new event, then at most every 30 minutes.
- After a `0`, a new `1` alarms again (at least 1 minute after the last alarm).

A device has one kind, so mixed messages are split:

| What arrives | Where it goes |
|---|---|
| Smoke or leak under a name that is something else | A new device `<name> Smoke` or `<name> Water Leak`, in the same room |
| Other readings under a smoke or leak device's name | A new device `<name> Readings`, in the same room |
| Smoke or leak under a smoke or leak sensor with no kind yet | That device, which learns its kind |

A rule watching the old name does not see readings that moved to a new device.

## Your own rules

A rule acts when its condition becomes true, not on every reading while it stays true. A rule that notifies sends at most one message a minute. A rule that switches a device sends nothing unless you choose how to be told. A sudden jump in a value is shown in the app only.

## Offline sensors

Each new sensor gets a rule that alerts when it sends nothing for 5 minutes. For smoke and leak detectors the alert also goes by email and text. A sensor that only reports changes should have this rule deleted.

## Device commands

`<address>` is the **Board address** shown for the device under Settings > Devices, for example `hall/door/1`.

| Direction | Topic | Message |
|---|---|---|
| Server to board | `home/commands/<address>` | `{"Command":"ON","CommandId":"9f1c...","Timestamp":"..."}` |
| Board to server | `home/status/<address>` | `{"State":"ON","CommandId":"9f1c..."}` |

Rules for every board:

- `ON` means on, open or **unlocked**. `OFF` means off, closed or **locked**.
- Act first, then report the real state with the same `CommandId`, even if nothing had to change.
- The server waits 5 seconds. With no answer, the app says so and keeps the old state.
- Report changes made at the device, and the state every 30 seconds or so, without a `CommandId`.
- Never retain command messages, and connect with a clean session, so old commands cannot run later.

## Automation rules

An Admin creates rules on the Rules page.

| Part | Choices |
|---|---|
| When | A sensor passes a limit or detects activity, or stops sending data |
| Then | Notify, turn a device on, or turn a device off |
| Notify by | In the app, email, text message |

- A rule switches its device once, when the condition becomes true, so a person can switch it back.
- Rules and timed scenes never unlock a door. Only a person can.

## Stored data

Sensor readings are kept for 90 days and the activity log for 180 days.
