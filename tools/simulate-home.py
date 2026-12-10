"""Pretend house: makes rooms with every kind of sensor, then keeps sending readings through the broker as the
`board` MQTT user, like real Arduinos would. Watch the site while it runs. Stop with Ctrl+C.

  python tools/simulate-home.py            # normal values, smoke and leak stay "off"
  python tools/simulate-home.py --alarms   # now and then a smoke or leak alarm (sends real alerts if email/SMS are set up!)
  python tools/simulate-home.py --cleanup  # remove the simulated rooms and devices again

Needs the API running, the broker on localhost:1883 and mosquitto/config/board-password.txt.
"""
import argparse, json, math, os, random, time, urllib.request
from pathlib import Path
import paho.mqtt.client as mqtt

ROOT = Path(__file__).resolve().parent.parent
API = os.environ.get("IOTENDRA_API", "http://localhost:5083/api")
ADMIN = (os.environ.get("IOTENDRA_ADMIN_USER", "admin"), os.environ.get("IOTENDRA_ADMIN_PASSWORD", "123456"))
ROOMS = ["Living Room", "Kitchen", "Bedroom", "Kids Room", "Bathroom"]
# sensors: suffix, device kind
KINDS = [("Temp", "Temperature"), ("Humidity", "Humidity"), ("Motion", "Motion"), ("Smoke", "Smoke"),
         ("Leak", "Leak"), ("CO2", "Readings")]
# things you switch: only a state (light on/off, door locked/unlocked, window and curtain open/closed), never a number
ACTUATORS = [("Light", "Light"), ("Door", "Door"), ("Window", "Window"), ("Curtain", "Curtain")]
OLD = {"Lux", "Extras"}  # sensors an earlier version made


def call(method, path, token=None, body=None):
    req = urllib.request.Request(f"{API}/{path}", method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})})
    with urllib.request.urlopen(req, timeout=15) as r:
        raw = r.read()
        return json.loads(raw) if raw else None


STATE = ROOT / "tools" / ".sim-state.json"  # ids of what this script made, so it never touches your own rooms and devices


def load_state(rooms, devices):
    if STATE.exists():
        return json.loads(STATE.read_text())
    # First run with this file: adopt what an earlier version of this script made (same names), once.
    mine = {k[0] for k in KINDS} | {a[0] for a in ACTUATORS} | OLD
    return {"rooms": {r["name"]: r["id"] for r in rooms if r["name"] in ROOMS},
            "devices": {d["name"]: d["id"] for d in devices
                        if d["name"].startswith(tuple(f"{r} " for r in ROOMS)) and d["name"].rsplit(" ", 1)[-1] in mine}}


def setup(token, cleanup):
    rooms = call("GET", "SubAccount", token)
    devices = call("GET", "devices", token)
    state = load_state(rooms, devices)
    live_devices = {d["id"]: d for d in devices}
    live_rooms = {r["id"] for r in rooms}
    wanted = {f"{r} {s}" for r in ROOMS for s, _ in KINDS + ACTUATORS}
    for name, id_ in list(state["devices"].items()):  # ours, but no longer wanted (or cleaning up)
        if cleanup or name not in wanted:
            if id_ in live_devices:
                call("DELETE", f"devices/{id_}", token)
            del state["devices"][name]
    if cleanup:
        for id_ in state["rooms"].values():
            if id_ in live_rooms:
                call("DELETE", f"SubAccount/{id_}", token)
        STATE.unlink(missing_ok=True)
        print("cleaned up")
        return [], {}
    names, switches = [], {}
    for room in ROOMS:
        if state["rooms"].get(room) not in live_rooms:
            state["rooms"][room] = call("POST", "SubAccount", token, {"name": room})["id"]
        for typ, items in ((0, KINDS), (1, ACTUATORS)):
            for suffix, kind in items:
                name = f"{room} {suffix}"
                dev = live_devices.get(state["devices"].get(name)) or call("POST", "devices", token, {"name": name, "type": typ, "kind": kind, "roomId": state["rooms"][room]})
                state["devices"][name] = dev["id"]
                if typ == 0:
                    names.append((room, name, kind, suffix))
                else:
                    switches[dev["mqttTopic"].removeprefix("home/commands/")] = False
    STATE.write_text(json.dumps(state))
    print(f"{len(ROOMS)} rooms, {len(names)} sensors and {len(switches)} switches ready")
    return names, switches


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--alarms", action="store_true")
    ap.add_argument("--cleanup", action="store_true")
    ap.add_argument("--every", type=float, default=4, help="seconds between rounds")
    a = ap.parse_args()
    token = call("POST", "auth/login", None, {"username": ADMIN[0], "password": ADMIN[1]})["token"]
    names, switches = setup(token, a.cleanup)
    if a.cleanup:
        return
    pw = (ROOT / "mosquitto/config/board-password.txt").read_text().strip()
    c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="IoTendra_Simulator")
    c.username_pw_set("board", pw)
    def report(topic, on, command_id=None):
        body = {"State": "ON" if on else "OFF"}
        if command_id: body["CommandId"] = command_id
        c.publish(f"home/status/{topic}", json.dumps(body), qos=1)

    def on_message(_c, _u, m):  # a command arrives: do it, then say so, like a real board
        topic = m.topic.removeprefix("home/commands/")
        try:
            cmd = json.loads(m.payload)
        except ValueError:
            return
        if topic in switches and str(cmd.get("Command", "")).upper() in ("ON", "OFF"):
            switches[topic] = cmd["Command"].upper() == "ON"
            report(topic, switches[topic], cmd.get("CommandId"))

    c.on_message = on_message
    c.on_connect = lambda *_: c.subscribe("home/commands/#", qos=1)
    c.connect("localhost", 1883)
    c.loop_start()

    temp = {r: 21 + i * 0.7 for i, r in enumerate(ROOMS)}
    hum = {r: 45 + i * 3 for i, r in enumerate(ROOMS)}
    motion_until = {r: 0 for r in ROOMS}
    alarm_until = {}
    tick = 0
    print("sending... Ctrl+C to stop")
    try:
        while True:
            tick += 1
            now = time.time()
            for room, name, kind, suffix in names:
                msg = {"DeviceName": name}
                if kind == "Temperature":
                    temp[room] += random.uniform(-0.15, 0.15); msg["temperature"] = round(temp[room], 1)
                elif kind == "Humidity":
                    hum[room] = min(80, max(30, hum[room] + random.uniform(-0.8, 0.8))); msg["humidity"] = round(hum[room], 1)
                elif kind == "Motion":
                    if random.random() < 0.12: motion_until[room] = now + 12
                    msg["motion"] = now < motion_until[room]
                elif kind in ("Smoke", "Leak"):
                    if a.alarms and name not in alarm_until and random.random() < 0.01: alarm_until[name] = now + 20
                    on = now < alarm_until.get(name, 0)
                    if not on: alarm_until.pop(name, None)
                    msg["Smoke" if kind == "Smoke" else "WaterLeak"] = on
                else:  # CO2
                    msg["CO2"] = round(450 + random.uniform(0, 250))
                c.publish("home/sensors/data", json.dumps(msg), qos=random.choice([0, 1]))
            time.sleep(a.every)
    except KeyboardInterrupt:
        pass
    c.loop_stop(); c.disconnect()


main()
