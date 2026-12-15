**English** | [Türkçe](README.tr.md)

# IoTendra

A smart home system: ESP32 boards send sensor readings over MQTT, a .NET API stores them and runs the rules, and a web app shows the home as a floor plan you can control.

## Credits

IoTendra started as a final project by three students. This repository is my own improved version of it.

## What it does

- **Floor plan:** click a room to see its sensors and control its lights, windows, curtains and doors. An Admin can rearrange the plan.
- **Safety alarms:** smoke and water leak always raise an alarm, with no rule needed.
- **Rules:** when a sensor passes a limit or stops sending, notify someone or switch a device.
- **Scenes:** switch several devices at once, by hand or at a set time.
- **Confirmed control:** a device shows its new state only after its board answers.
- **Roles:** Admin runs the home, Adult manages scenes, Child sees only the rooms they are allowed to.
- **Notifications:** in the app, and by email or text message when those are set up.
- **Comfort:** light and dark themes, four accent colours, a colour blindness mode, phone layout, and voice navigation.

## How it fits together

```
ESP32 boards  <── MQTT ──>  Mosquitto  <──>  .NET 8 API  <── REST + SignalR ──>  Angular web app
                                               │    │
                                          SQLite    MongoDB
                              (users, devices, rules)  (readings, activity log)
```

| Part | Built with |
|---|---|
| API | .NET 8, MediatR, Entity Framework Core, SignalR, MQTTnet |
| Web app | Angular 19, Chart.js |
| Data | SQLite and MongoDB 7 |
| Broker | Mosquitto 2, with passwords and an access list |
| Boards | ESP32 (Arduino) |

## Quick start

You need the .NET 8 SDK, Node.js and Docker Desktop. The broker passwords and the API's secrets have to be created first, so follow the [setup guide](SETUP.md).

## Documentation

- [Setup guide](SETUP.md): install, configure, run and test
- [MQTT and rules reference](docs/MQTT.md): message formats, alarms, device commands
- [Arduino guide](arduino/README.md): sketches and wiring

## Code conventions

- The web layer (`Api`) stays thin: a change with real rules goes in a MediatR handler in `Application`. Simple reads and edits may use `IApplicationDbContext` in the controller.
- An error is answered as `{ "message": "..." }`, in English.
- The signed-in person's ID is `User.UserId()`.
- Style is set in `.editorconfig`.

## Project layout

```
src/        API (Api, Application, Domain, Infrastructure)
frontend/   Angular web app
arduino/    ESP32 sketches
mosquitto/  broker configuration
tools/      pretend house, end-to-end check, test scripts
tests/      backend tests
docs/       reference
```
