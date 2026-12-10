export interface GroupableDevice {
  subAccountId?: string;
  type?: unknown;
  sensorType?: string;
}
export interface GroupableRoom {
  id: string;
  name: string;
}
export interface DeviceGroup<D> {
  /** Room id, '' for devices without a room, or 'new' for sensors that still need setting up. */
  id: string;
  title: string;
  devices: D[];
}

/** "New, needs setup" (a sensor with no kind and no room), then "No room", then rooms in order. Empty groups are left out. */
export function groupByRoom<D extends GroupableDevice>(devices: D[], rooms: GroupableRoom[]): DeviceGroup<D>[] {
  const known = new Set(rooms.map(r => r.id));
  const map = new Map<string, D[]>();
  for (const d of devices) {
    // Only the real assignment counts: the legacy `room` text survives an unassign.
    const inRoom = !!d.subAccountId && known.has(d.subAccountId);
    const id = inRoom ? d.subAccountId! : d.type === 'Sensor' && !d.sensorType ? 'new' : '';
    map.set(id, [...(map.get(id) ?? []), d]);
  }
  const out: DeviceGroup<D>[] = [];
  if (map.has('new')) out.push({ id: 'new', title: 'New, needs setup', devices: map.get('new')! });
  if (map.has('')) out.push({ id: '', title: 'No room', devices: map.get('')! });
  for (const r of rooms) if (map.has(r.id)) out.push({ id: r.id, title: r.name, devices: map.get(r.id)! });
  return out;
}

export interface KindOption { value: string; label: string }

export const ACTUATOR_KIND_OPTIONS: KindOption[] = ['Light', 'Window', 'Curtain', 'Door'].map(k => ({ value: k, label: k }));
export const SENSOR_KIND_OPTIONS: KindOption[] = [
  { value: 'Temperature', label: 'Temperature' },
  { value: 'Humidity', label: 'Humidity' },
  { value: 'Motion', label: 'Motion' },
  { value: 'Smoke', label: 'Smoke' },
  { value: 'Leak', label: 'Water leak' },
  { value: 'Light', label: 'Light level' },
  { value: 'Readings', label: 'Other readings' },
];

/** What the installer puts in the board code for this device. */
export function boardValue(d: { type?: unknown; mqttTopic?: string }): string {
  const topic = d.mqttTopic ?? '';
  if (d.type !== 'Sensor') return `Board address: ${topic.replace(/^home\/commands\//, '')}`;
  return `Board sends "DeviceName": "${topic.replace(/^home\//, '')}"`;
}

/** Warning text for the remove dialog. */
export function removeWarning(name: string, usage: { rules: string[]; scenes: string[] }): string {
  const parts = [`${name} is removed for good.`];
  if (usage.rules.length) parts.push(`These rules are deleted: ${usage.rules.join(', ')}.`);
  if (usage.scenes.length) parts.push(`It is taken out of these scenes: ${usage.scenes.join(', ')}.`);
  parts.push('If its board keeps sending, a sensor appears again under "New, needs setup".');
  return parts.join(' ');
}
