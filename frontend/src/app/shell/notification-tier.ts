// Priority tiers for notifications. Pure, so Node can test it.

export interface Note {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'info' | 'warning' | 'alert';
}

/** critical: danger to people or the home; important: other alerts; notice: warnings; info: only in the bell list. */
export type Tier = 'critical' | 'important' | 'notice' | 'info';

export const TIER_LABEL: Record<Tier, string> = { critical: 'Critical', important: 'Important', notice: 'Notice', info: 'Info' };

const RANK: Record<Tier, number> = { critical: 0, important: 1, notice: 2, info: 3 };
const OFFLINE = /offline|sent nothing/i;
const DANGER = /smoke|leak|flood|fire|\bgas\b|intru|burglar|break-?in|panic/i;

export function tierOf(n: Pick<Note, 'type' | 'title' | 'message'>): Tier {
  const text = `${n.title} ${n.message}`;
  // The server stores most things as "alert", so the words decide: a silent light sensor is only a notice, a silent smoke sensor is not.
  if (n.type === 'alert') return DANGER.test(text) ? 'critical' : OFFLINE.test(text) ? 'notice' : 'important';
  return n.type === 'warning' ? 'notice' : 'info';
}

export interface StackItem extends Note {
  tier: Tier;
  /** What snoozing remembers: the title for a group, title and message for a single one. */
  key: string;
  /** How many notifications this card stands for. */
  count: number;
  /** Every notification with this same title and message (an alarm repeats; the screen shows it once). */
  ids: string[];
}

/** What the on-screen stack shows: no info, repeats folded into one, most urgent first (newest first within a tier). */
export function stackItems(list: Note[]): StackItem[] {
  const byKey = new Map<string, StackItem>();
  for (const n of list) {
    const tier = tierOf(n);
    if (tier === 'info') continue;
    const key = `${n.title}\n${n.message}`;
    const seen = byKey.get(key);
    if (seen) seen.ids.push(n.id);
    else byKey.set(key, { ...n, tier, ids: [n.id], key, count: 1 });
  }
  return groupSameTitle([...byKey.values()]).sort((a, b) => RANK[a.tier] - RANK[b.tier]);
}

const WHO = /^(.+?) has sent nothing/;

/** Six "Sensor offline" cards become one card that names the sensors. Critical ones are never merged: each must be seen. */
function groupSameTitle(items: StackItem[]): StackItem[] {
  const out: StackItem[] = [];
  const said = new Map<StackItem, string[]>();
  for (const it of items) {
    const into = it.tier === 'critical' ? undefined : out.find(o => o.tier === it.tier && o.title === it.title);
    if (!into) { out.push(it); continue; }
    said.set(into, [...(said.get(into) ?? [into.message]), it.message]);
    into.ids.push(...it.ids);
    into.count += it.count;
    into.key = into.title;
  }
  for (const [it, msgs] of said) {
    const names = msgs.map(m => WHO.exec(m)?.[1]);
    it.message = names.every(Boolean)
      ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}`
      : `${msgs.length} of these. Open the list to see each.`;
  }
  return out;
}

