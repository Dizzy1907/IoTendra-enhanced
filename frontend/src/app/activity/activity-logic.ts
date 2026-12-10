/** Pure helpers for the Activity page. No imports, so `node --test` can run them. */

const WHO = (user: string) => user.trim() || 'Someone';

/** Plain sentence for a stored event type; unknown types become readable words. */
export function eventSentence(eventType: string, user: string, details = ''): string {
  const who = WHO(user);
  switch (eventType) {
    case 'LOGIN_SUCCESS': return `${who} signed in`;
    case 'LOGIN_FAILED': return `Sign-in failed for ${who}`;
    case 'LOGIN_INACTIVE': return `${who} tried to sign in, but the account is not active`;
    case 'USER_CREATED': return `Account created for ${who}`;
    case 'USER_UPDATED': return `Account changed for ${who}`;
    case 'USER_DELETED': return `Account deleted for ${who}`;
    case 'USER_ACTIVATED': return `${who} activated their account`;
    case 'STATUS_CHANGE': {
      const on = /active:\s*true/i.test(details), off = /active:\s*false/i.test(details);
      return on ? `Account enabled for ${who}` : off ? `Account disabled for ${who}` : `Account status changed for ${who}`;
    }
    case 'SUBACCOUNT_ASSIGN': return `${who} was assigned to a sub-account`;
    case 'ROLE_CHANGE': return `Role changed for ${who}`;
    case 'RULE_CREATED': return `${who} created a rule`;
    case 'RULE_UPDATED': return `${who} changed a rule`;
    case 'RULE_DELETED': return `${who} deleted a rule`;
    case 'ALARM_TRIGGERED': return 'An alarm went off';
    default: return readable(eventType);
  }
}

/** "SENSOR_OFFLINE" or "sensorOffline" -> "Sensor offline". */
export function readable(eventType: string): string {
  const words = (eventType || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-\s]+/g, ' ').trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : 'Unknown event';
}

/** Event kinds worth a warning mark, so state never relies on colour alone. */
export function eventKind(eventType: string): 'alert' | 'warning' | 'info' {
  if (/ALARM|FAILED/.test(eventType)) return 'alert';
  if (/INACTIVE|DELETED/.test(eventType)) return 'warning';
  return 'info';
}

export interface Filters { eventType: string; user: string; from: string; to: string }

/** Query string for /api/AuditLogs/filter. Dates are yyyy-mm-dd in local time; the server needs both ends or neither. */
export function buildQuery(f: Filters, now: Date, limit: number): string {
  const p = new URLSearchParams();
  const day = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  if (f.from || f.to) {
    const from = f.from ? day(f.from) : new Date(0);
    const to = f.to ? new Date(new Date(day(f.to).getFullYear(), day(f.to).getMonth(), day(f.to).getDate() + 1).getTime() - 1) : now;
    p.set('from', from.toISOString());
    p.set('to', to.toISOString());
  }
  if (f.eventType) p.set('eventType', f.eventType);
  if (f.user.trim()) p.set('username', f.user.trim());
  p.set('limit', String(limit));
  return p.toString();
}

export function datesInvalid(f: Filters): boolean {
  return !!f.from && !!f.to && f.from > f.to;
}

/** "5 min ago", "3 h ago", "yesterday"; empty once it is older than that (the exact date is next to it). */
export function ago(iso: string, now: Date): string {
  const ms = now.getTime() - new Date(iso).getTime();
  if (isNaN(ms) || ms < 0) return '';
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  return h < 48 ? 'yesterday' : '';
}
