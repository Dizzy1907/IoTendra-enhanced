// Pure helpers for the profile's notification settings. No imports: `npm test` runs this file directly in Node.

/** The server's RuleEngineService reads `notifications`, `notifyByEmail` and `notifyBySms` by name. */
export interface NotificationPrefs {
  notifications: boolean;
  notifyByEmail: boolean;
  notifyBySms: boolean;
  tempUnit: 'C' | 'F';
}

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  notifications: true,
  notifyByEmail: true,
  notifyBySms: false,
  tempUnit: 'C',
};

function parseObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function parseNotificationPrefs(raw: string | null | undefined): NotificationPrefs {
  const p = parseObject(raw);
  const flag = (k: 'notifications' | 'notifyByEmail' | 'notifyBySms') =>
    typeof p[k] === 'boolean' ? (p[k] as boolean) : DEFAULT_NOTIFICATIONS[k];
  return {
    notifications: flag('notifications'),
    notifyByEmail: flag('notifyByEmail'),
    notifyBySms: flag('notifyBySms'),
    tempUnit: p['tempUnit'] === 'F' ? 'F' : 'C',
  };
}

/** Full preferences JSON with only `patch`'s keys changed; every other key (theme, rule engine) is kept. */
export function mergePrefs(raw: string | null | undefined, patch: Record<string, unknown>): string {
  return JSON.stringify({ ...parseObject(raw), ...patch });
}
