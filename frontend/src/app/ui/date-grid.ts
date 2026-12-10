// Calendar maths for the date picker. Pure, so Node can test it. Dates travel as "yyyy-mm-dd" text.

export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

/** "2026-12-02" to its parts (month 0-11), or null when it is not a real date. */
export function fromIso(iso: string): { y: number; m: number; d: number } | null {
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!hit) return null;
  const [y, m, d] = [+hit[1], +hit[2] - 1, +hit[3]];
  const real = new Date(y, m, d);
  return real.getFullYear() === y && real.getMonth() === m && real.getDate() === d ? { y, m, d } : null;
}

export interface DayCell { iso: string; day: number; inMonth: boolean }

/** Six weeks starting on Monday, with the days of the neighbouring months filling the gaps. */
export function monthGrid(y: number, m: number): DayCell[] {
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(y, m, 1 - lead + i);
    return { iso: toIso(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === m };
  });
}

/** "2 Dec 2026" for the field. */
export function shown(iso: string): string {
  const p = fromIso(iso);
  return p ? `${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}` : '';
}

/** Move an ISO date by a number of days. */
export function addDays(iso: string, days: number): string {
  const p = fromIso(iso)!;
  const d = new Date(p.y, p.m, p.d + days);
  return toIso(d.getFullYear(), d.getMonth(), d.getDate());
}
