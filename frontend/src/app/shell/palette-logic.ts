// Ranking for the search palette. Pure, so Node can test it.

export interface PaletteItem {
  id: string;
  group: 'Pages' | 'Rooms' | 'Scenes' | 'Devices';
  label: string;
  /** Small grey text after the label, such as the room a device is in. */
  hint?: string;
  /** Where it goes, as router commands, plus optional query params. */
  go: string[];
  query?: Record<string, string>;
}

const GROUP_RANK = { Pages: 0, Rooms: 1, Scenes: 2, Devices: 3 } as const;

/** Starts-with beats a word that starts with it, which beats appearing anywhere; no match is dropped. Letters are compared without case. */
function score(text: string, q: string): number {
  const t = text.toLowerCase();
  if (t.startsWith(q)) return 0;
  if (t.split(/[\s_\-.]+/).some(w => w.startsWith(q))) return 1;
  return t.includes(q) ? 2 : -1;
}

/** Best matches first (then page, room, scene, device), at most `limit`. An empty search lists the pages and rooms. */
export function search(items: PaletteItem[], text: string, limit = 12): PaletteItem[] {
  const q = text.trim().toLowerCase();
  if (!q) return items.filter(i => i.group === 'Pages' || i.group === 'Rooms').slice(0, limit);
  return items
    .map(i => ({ i, s: Math.min(score(i.label, q) < 0 ? 9 : score(i.label, q), i.hint ? (score(i.hint, q) < 0 ? 9 : score(i.hint, q) + 1) : 9) }))
    .filter(x => x.s < 9)
    .sort((a, b) => a.s - b.s || GROUP_RANK[a.i.group] - GROUP_RANK[b.i.group] || a.i.label.localeCompare(b.i.label))
    .slice(0, limit)
    .map(x => x.i);
}
