// Pure scene logic: describe actions in one line, read stored configs, schedule <-> cron,
// and build default actions per template. No runtime imports (type imports are erased).
import type { SceneAction, SmartSceneConfig } from '../core/models/smart-scene.model';

export type ActionKind = 'light' | 'curtain' | 'window' | 'door' | 'temperature' | 'alert' | 'other';

type Controllable = 'light' | 'curtain' | 'window' | 'door';
interface KindSource { name: string; type?: unknown; sensorType?: string }

/** What a scene can switch: the chosen kind, else a guess from the name. Sensors never. */
export function controlKind(d: KindSource): Controllable | null {
    if (d.type === 'Sensor') return null;
    const chosen = (d.sensorType ?? '').toLowerCase();
    if (chosen === 'light' || chosen === 'curtain' || chosen === 'window' || chosen === 'door') return chosen;
    const n = (d.name ?? '').toLowerCase();
    if (n.includes('light') || n.includes('chandelier')) return 'light';
    if (n.includes('curtain')) return 'curtain';
    if (n.includes('window')) return 'window';
    if (n.includes('door')) return 'door';
    return null;
}

export function actionKind(a: Pick<SceneAction, 'actionType' | 'deviceName'>, device?: KindSource): ActionKind {
    if (a.actionType === 'SET_TEMPERATURE') return 'temperature';
    if (a.actionType === 'NOTIFY') return 'alert';
    return controlKind(device ?? { name: a.deviceName ?? '' }) ?? 'other';
}

const NOUN: Record<'light' | 'curtain' | 'window' | 'door', [string, string]> = {
    light: ['light', 'lights'],
    curtain: ['curtain', 'curtains'],
    window: ['window', 'windows'],
    door: ['door', 'doors'],
};

function verb(kind: ActionKind, on: boolean): string {
    if (kind === 'light') return on ? 'turns on' : 'turns off';
    return on ? 'opens' : 'closes';
}

function joinList(parts: string[]): string {
    if (parts.length <= 1) return parts[0] ?? '';
    return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "Turns off 6 lights, closes 1 window and opens 1 curtain." Empty string when there are no actions. */
export function describeActions(actions: SceneAction[], devices: SceneDevice[] = []): string {
    const groups = new Map<string, { kind: ActionKind; on: boolean; n: number }>();
    const extra: string[] = [];
    for (const a of actions) {
        const kind = actionKind(a, devices.find(d => d.id === a.deviceId));
        if (kind === 'temperature') {
            extra.push(`sets the temperature to ${a.targetTemperature ?? 22}°${a.tempUnit ?? 'C'}`);
        } else if (kind === 'alert') {
            if (!extra.includes('sends an alert')) extra.push('sends an alert');
        } else if (kind !== 'other') {
            const on = a.targetState !== 'OFF';
            const key = `${kind}:${on}`;
            const g = groups.get(key) ?? { kind, on, n: 0 };
            g.n++;
            groups.set(key, g);
        }
    }
    // Same verb in a row reads better merged: "closes 2 windows and 1 door".
    const merged: { v: string; items: string[] }[] = [];
    for (const g of groups.values()) {
        const v = verb(g.kind, g.on);
        const [one, many] = NOUN[g.kind as 'light'];
        const item = `${g.n} ${g.n === 1 ? one : many}`;
        const prev = merged[merged.length - 1];
        if (prev && prev.v === v) prev.items.push(item);
        else merged.push({ v, items: [item] });
    }
    const all = [...merged.map(m => `${m.v} ${joinList(m.items)}`), ...extra];
    if (all.length === 0) return '';
    const text = joinList(all);
    return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}

/** Stored config JSON can be PascalCase or camelCase. Returns null when empty or unreadable. */
export function parseConfig(json: string | undefined | null): SmartSceneConfig | null {
    if (!json || json === '{}') return null;
    try {
        const c = JSON.parse(json);
        const triggers = (c.Triggers || c.triggers || []).map((t: any) => ({
            room: t.Room ?? t.room,
            sensorType: t.SensorType ?? t.sensorType,
            condition: t.Condition ?? t.condition,
            threshold: t.Threshold ?? t.threshold,
            actions: (t.Actions || t.actions || []).map((a: any) => ({
                room: a.Room ?? a.room,
                deviceId: a.DeviceId ?? a.deviceId,
                deviceName: a.DeviceName ?? a.deviceName,
                actionType: a.ActionType ?? a.actionType,
                targetState: a.TargetState ?? a.targetState,
                dimPercentage: a.DimPercentage ?? a.dimPercentage,
                targetTemperature: a.TargetTemperature ?? a.targetTemperature,
                tempUnit: a.TempUnit ?? a.tempUnit,
                notificationMessage: a.NotificationMessage ?? a.notificationMessage,
            })),
        }));
        return {
            roomNames: c.RoomNames || c.roomNames || [],
            triggers,
            schedule: {
                cron: c.Schedule?.Cron || c.schedule?.cron || '',
                days: c.Schedule?.Days || c.schedule?.days || [],
                time: c.Schedule?.Time || c.schedule?.time || '',
            },
        };
    } catch {
        return null;
    }
}

export function actionsOf(config: SmartSceneConfig | null): SceneAction[] {
    return config ? config.triggers.flatMap(t => t.actions) : [];
}

/** "HH:mm" from a daily cron like "30 8 * * *". Empty for manual and non-daily (weekday, interval) crons. */
export function cronToTime(cron: string | undefined | null): string {
    if (!cron) return '';
    const p = cron.trim().split(/\s+/);
    if (p.length < 2 || !/^\d+$/.test(p[0]) || !/^\d+$/.test(p[1]) || p.slice(2).some(f => f !== '*')) return '';
    return `${p[1].padStart(2, '0')}:${p[0].padStart(2, '0')}`;
}

export function timeToCron(time: string): string {
    const m = /^(\d{1,2}):(\d{2})$/.exec(time ?? '');
    if (!m) return '';
    return `${Number(m[2])} ${Number(m[1])} * * *`;
}

/** Cron to save on edit: the original (weekday, interval...) unless the user changed the time field shown from it. */
export function editedCron(original: string | undefined | null, time: string): string {
    return time === cronToTime(original) ? original ?? '' : timeToCron(time);
}

export function scheduleText(cron: string | undefined | null): string {
    const t = cronToTime(cron);
    return t ? `Daily at ${t}` : cron ? `Schedule ${cron}` : 'Manual';
}

export const TEMPLATE_NAMES: Record<number, string> = {
    0: 'Good morning',
    1: 'Cinema mode',
    2: 'Away mode',
    3: 'Relax mode',
    4: 'Custom scene',
};

export interface SceneDevice { id: string; name: string; room?: string; type?: unknown; sensorType?: string }

/** Devices a template acts on by default (the old wizard's rules). */
export function devicesForTemplate<T extends SceneDevice>(devices: T[], type: number, room: string): T[] {
    // First word is the kind; any further words must be in the name.
    const has = (d: T, kind: Controllable, ...w: string[]) => controlKind(d) === kind && w.every(x => d.name.toLowerCase().includes(x));
    switch (type) {
        case 0: return devices.filter(d => has(d, 'curtain'));
        case 1: return devices.filter(d => has(d, 'curtain') || has(d, 'light'));
        case 2: return devices.filter(d => has(d, 'light') || has(d, 'window') || has(d, 'door') || has(d, 'curtain'));
        case 3:
            if (room !== 'Parent Bedroom') return [];
            return devices.filter(d => has(d, 'window', 'left') || has(d, 'light', 'ceiling') || has(d, 'light', 'night') || has(d, 'door') || has(d, 'curtain'));
        default: return devices;
    }
}

/** Rooms a template starts with (the old wizard's rules). */
export function defaultRoomNames(type: number, all: string[]): string[] {
    const pick = (names: string[]) => all.filter(r => names.some(n => n.toLowerCase() === r.toLowerCase()));
    switch (type) {
        case 0: return pick(['Kitchen', 'Parent Bedroom', 'Kids Room']);
        case 1: return pick(['Kids Room']);
        case 2: return [...all];
        case 3: return pick(['Parent Bedroom']);
        default: return [];
    }
}

/** The action a device gets by default for a template; null for devices a scene cannot control. */
export function defaultAction(device: SceneDevice, room: string, type: number): SceneAction | null {
    const kind = controlKind(device);
    const n = device.name.toLowerCase();
    const base = { room, deviceId: device.id, deviceName: device.name };
    if (kind === 'light') {
        let s: 'ON' | 'OFF' = 'ON';
        if (type === 1 || type === 2) s = 'OFF';
        else if (type === 3 && room === 'Parent Bedroom' && n.includes('ceiling')) s = 'OFF';
        return { ...base, actionType: 'SET_STATE', targetState: s, dimPercentage: 100 };
    }
    if (kind === 'curtain') {
        return { ...base, actionType: 'SET_STATE', targetState: type === 1 || type === 2 ? 'OFF' : 'ON', dimPercentage: 100 };
    }
    if (kind === 'window' || kind === 'door') {
        const open = type === 3 && room === 'Parent Bedroom' && kind === 'window' && n.includes('left');
        return { ...base, actionType: 'SET_STATE', targetState: open ? 'ON' : 'OFF', dimPercentage: 100 };
    }
    return null;
}

/** Wording for the per-device choice in the form. */
export function stateLabel(device: KindSource, state: 'ON' | 'OFF' | undefined): string {
    if (controlKind(device) === 'light') return state === 'OFF' ? 'Turn off' : 'Turn on';
    return state === 'OFF' ? 'Close' : 'Open';
}

/** Devices with `room` set to the name of the room they are assigned to now (none when unassigned). */
export function withRoomNames<T extends { subAccountId?: string; room?: string }>(devices: T[], rooms: { id: string; name: string }[]): T[] {
    const names = new Map(rooms.map(r => [r.id, r.name]));
    return devices.map(d => ({ ...d, room: names.get(d.subAccountId ?? '') }));
}

/**
 * Moves a saved scene's rooms to where its devices are now (moved device, renamed room).
 * An action whose device has no room keeps its saved room name, so it can still be unticked.
 */
export function rebaseScene(savedRooms: string[], actions: SceneAction[], devices: SceneDevice[]) {
    const now = new Map(devices.map(d => [d.id, d.room]));
    const next = actions.map(a => ({ ...a, room: now.get(a.deviceId ?? '') || a.room }));
    const left = new Set(actions.filter((a, i) => a.room !== next[i].room).map(a => a.room));
    const kept = savedRooms.filter(r => !left.has(r) || next.some(a => a.room === r));
    const rooms = [...new Set([...kept, ...next.map(a => a.room)].filter((r): r is string => !!r))];
    return { rooms, actions: next };
}

/** Roles to tick when editing: a scene with no limit is visible to every role. */
export function editRoles(saved: string[] | undefined | null, all: string[]): string[] {
    return saved?.length ? saved : all;
}

/** Roles to save: Admin is always in, so "only Admin" never turns into the empty "everyone" list. */
export function savedRoles(selected: string[], adminId: string | undefined): string[] {
    return adminId && !selected.includes(adminId) ? [...selected, adminId] : selected;
}
