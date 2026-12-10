// Pure grouping and status-text logic for the home floor plan.
// No runtime imports: the type import below is erased.
import type { Device } from '../services/device.service';

export type DeviceKind =
    | 'light' | 'window' | 'curtain' | 'door'
    | 'temperature' | 'humidity' | 'motion' | 'smoke' | 'leak' | 'other';

const ACTUATOR_KINDS: Record<string, DeviceKind> = { Light: 'light', Window: 'window', Curtain: 'curtain', Door: 'door' };

const SENSOR_RULES: [RegExp, DeviceKind][] = [
    [/temperature|heat/i, 'temperature'],
    [/humidity/i, 'humidity'],
    [/motion/i, 'motion'],
    [/smoke/i, 'smoke'],
    [/leak|water/i, 'leak'],
];

function sensorKind(text: string): DeviceKind {
    for (const [re, kind] of SENSOR_RULES) {
        if (re.test(text)) return kind;
    }
    return 'other';
}

export function deviceKind(d: Device): DeviceKind {
    const name = d.name ?? '';
    // A chosen kind decides; the name is only a guess for older devices without one.
    if (d.type === 'Sensor') return sensorKind(d.sensorType || name);
    const chosen = ACTUATOR_KINDS[d.sensorType ?? ''];
    if (chosen) return chosen;
    if (/\blight\b|chandelier/i.test(name)) return 'light';
    if (/\bwindow\b/i.test(name)) return 'window';
    if (/\bcurtain\b/i.test(name)) return 'curtain';
    if (/\bdoor\b|\bentry\b/i.test(name)) return 'door';
    return sensorKind(`${d.sensorType ?? ''} ${name}`);
}

const SIDE = /\s*-\s*(left|right)\s*$/i;

export function windowPairs(devices: Device[]): { label: string; left?: Device; right?: Device }[] {
    const pairs = new Map<string, { label: string; left?: Device; right?: Device }>();
    for (const d of devices) {
        if (deviceKind(d) !== 'window') continue;
        const side = SIDE.exec(d.name)?.[1]?.toLowerCase();
        let label = d.name.replace(SIDE, '');
        const at = label.search(/\bwindow\b/i);
        if (at > 0) label = label.slice(at);
        let pair = pairs.get(label);
        if (!pair) {
            pair = { label };
            pairs.set(label, pair);
        }
        if (side === 'right') pair.right = d;
        else pair.left = d;
    }
    return [...pairs.values()];
}

export function shortName(d: Device, room: string): string {
    const name = d.name ?? '';
    const r = (room ?? '').trim();
    if (r && name.toLowerCase().startsWith(r.toLowerCase() + ' ')) {
        return name.slice(r.length).trim();
    }
    return name;
}

function ofKind(devices: Device[], kind: DeviceKind): Device[] {
    return (devices ?? []).filter(d => deviceKind(d) === kind);
}

export function roomSummary(roomDevices: Device[]): string {
    const facts: string[] = [];
    const lightsOn = ofKind(roomDevices, 'light').filter(d => d.isActive).length;
    if (lightsOn) facts.push(`${lightsOn} ${lightsOn === 1 ? 'light' : 'lights'}`);
    const doors = ofKind(roomDevices, 'door');
    if (doors.some(d => d.isActive)) facts.push('Unlocked');
    if (ofKind(roomDevices, 'window').some(d => d.isActive)) facts.push('Window open');
    if (doors.length && !doors.some(d => d.isActive)) facts.push('Locked');
    return facts.slice(0, 2).join(', ');
}

export function houseSentence(rooms: { name: string; devices: Device[] }[]): string {
    const parts: string[] = [];
    let lights = 0;
    let doors = 0;
    let unlocked = 0;
    const windowRooms: string[] = [];
    for (const room of rooms ?? []) {
        const devices = room?.devices ?? [];
        lights += ofKind(devices, 'light').filter(d => d.isActive).length;
        if (ofKind(devices, 'window').some(d => d.isActive) && room.name) windowRooms.push(room.name);
        const rd = ofKind(devices, 'door');
        doors += rd.length;
        unlocked += rd.filter(d => d.isActive).length;
    }
    if (lights) parts.push(`${lights} ${lights === 1 ? 'light' : 'lights'} on`);
    if (windowRooms.length === 1) parts.push(`${windowRooms[0]} window open`);
    else if (windowRooms.length > 1) parts.push(`windows open in ${windowRooms.slice(0, -1).join(', ')} and ${windowRooms[windowRooms.length - 1]}`);
    if (unlocked) parts.push(`${unlocked} ${unlocked === 1 ? 'door' : 'doors'} unlocked`);
    else if (doors && parts.length) parts.push('all doors locked');
    return parts.length ? parts.join('; ') : 'Everything is off and closed';
}

export type LoadState = 'loading' | 'failed' | 'ready';

/** The top line. It only describes the house when both rooms and devices are known to be current. */
export function homeStatus(rooms: LoadState, devices: LoadState, list: { name: string; devices: Device[] }[]): string {
    if (rooms === 'failed' || devices === 'failed') return "Can't check your home right now";
    if (rooms === 'loading' || devices === 'loading') return 'Checking your home…';
    return list.length ? houseSentence(list) : 'No rooms to show';
}

/** What a device is doing while we wait for its board. `on` is the state asked for. */
export function waitingWord(kind: DeviceKind, on: boolean): string {
    switch (kind) {
        case 'door': return on ? 'Unlocking…' : 'Locking…';
        case 'window':
        case 'curtain': return on ? 'Opening…' : 'Closing…';
        default: return on ? 'Turning on…' : 'Turning off…';
    }
}

/** Why a command did not happen, from the HTTP status of POST /Devices/{id}/control. */
export function commandFailure(status: number, name: string): string {
    if (status === 504) return `${name} did not answer.`;
    if (status === 503) return `Couldn't reach home. ${name} was not changed.`;
    if (status === 409) return `${name} answered but did not change.`;
    return `Couldn't change ${name}. Check the connection and try again.`;
}
