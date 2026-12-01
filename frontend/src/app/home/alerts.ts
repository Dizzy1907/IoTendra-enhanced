// When a smoke, leak or motion reading counts as an active alert. Pure, so Node can test it.
import type { HomeAlert } from './alert-strip/alert-strip.component';

/** Readings older than this are ignored, so a sensor that went offline mid-alarm goes quiet. */
export const ALARM_MAX_AGE_MS = 10 * 60 * 1000;

const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

export function isFreshAlarm(value: number | undefined, timestamp: string | undefined, now: number): boolean {
    return alarmState(value, timestamp, now) === 'on';
}

/** 'unknown' when there is no recent reading, so an offline sensor is never shown as clear. */
export function alarmState(value: number | undefined, timestamp: string | undefined, now: number): 'on' | 'clear' | 'unknown' {
    if (value === undefined || !timestamp) return 'unknown';
    // A timestamp without a zone is UTC from the server, not local time.
    const at = Date.parse(HAS_ZONE.test(timestamp) ? timestamp : timestamp + 'Z');
    if (!Number.isFinite(at) || now - at > ALARM_MAX_AGE_MS) return 'unknown';
    return value > 0 ? 'on' : 'clear';
}

/** A smoke or leak sensor as GET /Readings/safety returns it. */
export interface SafetyReading {
    deviceId: string;
    deviceName: string;
    kind: 'smoke' | 'leak';
    room: string | null;
    value: number;
    timestamp: string;
}

/** `own` alerts plus fresh smoke and leak alarms from anywhere else, never the same sensor twice. */
export function safetyAlerts(own: HomeAlert[], safety: SafetyReading[], now: number): HomeAlert[] {
    const seen = new Set(own.map(a => a.id));
    const more = safety
        .filter(s => !seen.has(s.deviceId) && isFreshAlarm(s.value, s.timestamp, now))
        .map(s => ({ id: s.deviceId, kind: s.kind, place: s.room || s.deviceName }));
    return [...own, ...more];
}
