// Optimistic device state: the UI shows `pending` values on top of the server list
// until the request settles. On error the entry is reverted, so the server value shows again.
// No runtime imports: the type import below is erased.
import type { Device } from '../services/device.service';

export function applyPending(devices: Device[], pending: Map<string, boolean>): Device[] {
    if (!pending.size) return devices;
    return devices.map(d => (pending.has(d.id) && pending.get(d.id) !== d.isActive ? { ...d, isActive: pending.get(d.id)! } : d));
}

export function revert(pending: Map<string, boolean>, id: string): Map<string, boolean> {
    const next = new Map(pending);
    next.delete(id);
    return next;
}
