export interface GroupableDevice {
  subAccountId?: string;
}
export interface GroupableRoom {
  id: string;
  name: string;
}
export interface DeviceGroup<D> {
  /** Room id, or '' for devices without a room. */
  id: string;
  title: string;
  devices: D[];
}

/** Groups devices by room: "No room" first (only if used), then rooms in the given order (only if they have devices). */
export function groupByRoom<D extends GroupableDevice>(devices: D[], rooms: GroupableRoom[]): DeviceGroup<D>[] {
  const known = new Set(rooms.map(r => r.id));
  const map = new Map<string, D[]>();
  for (const d of devices) {
    // Only the real assignment counts: the legacy `room` text survives an unassign.
    const id = d.subAccountId && known.has(d.subAccountId) ? d.subAccountId : '';
    map.set(id, [...(map.get(id) ?? []), d]);
  }
  const out: DeviceGroup<D>[] = [];
  if (map.has('')) out.push({ id: '', title: 'No room', devices: map.get('')! });
  for (const r of rooms) if (map.has(r.id)) out.push({ id: r.id, title: r.name, devices: map.get(r.id)! });
  return out;
}
