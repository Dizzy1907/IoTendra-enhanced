// When a smoke, leak or motion reading counts as an active alert. Pure, so Node can test it.

/** Readings older than this are ignored, so a sensor that went offline mid-alarm goes quiet. */
export const ALARM_MAX_AGE_MS = 10 * 60 * 1000;

const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

export function isFreshAlarm(value: number | undefined, timestamp: string | undefined, now: number): boolean {
    if (!(value !== undefined && value > 0) || !timestamp) return false;
    // A timestamp without a zone is UTC from the server, not local time.
    const at = Date.parse(HAS_ZONE.test(timestamp) ? timestamp : timestamp + 'Z');
    return Number.isFinite(at) && now - at <= ALARM_MAX_AGE_MS;
}
