// Pure floor-plan layout logic. No runtime imports so Node can run it directly.

export const PLAN_COLS = 12;
export const PLAN_ROWS = 8;

export interface Rect { x: number; y: number; w: number; h: number }
export interface PlanRoom { id: string; name: string; rect: Rect | null }

export interface RoomInput {
  id: string;
  name: string;
  planX?: number | null;
  planY?: number | null;
  planW?: number | null;
  planH?: number | null;
}

export const DEFAULT_LAYOUT: Record<string, Rect> = {
  'Garage': { x: 0, y: 0, w: 4, h: 3 },
  'Hall': { x: 4, y: 0, w: 4, h: 3 },
  'Kitchen': { x: 8, y: 0, w: 4, h: 4 },
  'Corridor': { x: 0, y: 3, w: 8, h: 2 },
  'Kids Room': { x: 0, y: 5, w: 4, h: 3 },
  'Parent Bedroom': { x: 4, y: 5, w: 4, h: 3 },
  'Bathroom': { x: 8, y: 4, w: 4, h: 4 },
};

const DEFAULTS_BY_LOWER: Record<string, Rect> = Object.fromEntries(
  Object.entries(DEFAULT_LAYOUT).map(([k, v]) => [k.toLowerCase(), v]));

// Compares W against COLS - X (never X + W) so huge values cannot overflow.
export function inBounds(r: Rect): boolean {
  return Number.isInteger(r.x) && Number.isInteger(r.y) && Number.isInteger(r.w) && Number.isInteger(r.h)
    && r.x >= 0 && r.y >= 0 && r.w >= 1 && r.h >= 1
    && r.w <= PLAN_COLS - r.x && r.h <= PLAN_ROWS - r.y;
}

// Half-open intervals: touching edges do not overlap.
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function canPlace(rect: Rect, others: Rect[]): boolean {
  return inBounds(rect) && !others.some(o => overlaps(rect, o));
}

export function findFreeSpot(w: number, h: number, taken: Rect[]): Rect | null {
  const sizes = [[w, h], [4, 3], [3, 2], [2, 2]];
  for (const [sw, sh] of sizes) {
    for (let y = 0; y < PLAN_ROWS; y++) {
      for (let x = 0; x < PLAN_COLS; x++) {
        const r = { x, y, w: sw, h: sh };
        if (canPlace(r, taken)) return r;
      }
    }
  }
  return null;
}

function savedRect(r: RoomInput): Rect | null {
  if (r.planX == null || r.planY == null || r.planW == null || r.planH == null) return null;
  return { x: r.planX, y: r.planY, w: r.planW, h: r.planH };
}

export function resolveLayout(rooms: RoomInput[]): { placed: PlanRoom[]; unplaced: PlanRoom[] } {
  const rects: (Rect | null)[] = rooms.map(() => null);
  const taken: Rect[] = [];

  // Pass 1: saved rects win over anyone's default.
  rooms.forEach((room, i) => {
    const s = savedRect(room);
    if (s && canPlace(s, taken)) { rects[i] = s; taken.push(s); }
  });
  // Pass 2: default rect, else a free spot.
  rooms.forEach((room, i) => {
    if (rects[i]) return;
    const d = DEFAULTS_BY_LOWER[room.name.trim().toLowerCase()];
    const r = d && canPlace(d, taken) ? { ...d } : findFreeSpot(4, 3, taken);
    if (r) { rects[i] = r; taken.push(r); }
  });

  const placed: PlanRoom[] = [];
  const unplaced: PlanRoom[] = [];
  rooms.forEach((room, i) => {
    const pr = { id: room.id, name: room.name, rect: rects[i] };
    (pr.rect ? placed : unplaced).push(pr);
  });
  return { placed, unplaced };
}

export function moveRect(r: Rect, dx: number, dy: number): Rect {
  const x = Math.min(Math.max(r.x + dx, 0), PLAN_COLS - r.w);
  const y = Math.min(Math.max(r.y + dy, 0), PLAN_ROWS - r.h);
  return { ...r, x, y };
}

export function resizeRect(r: Rect, dw: number, dh: number): Rect {
  const w = Math.min(Math.max(r.w + dw, 1), PLAN_COLS - r.x);
  const h = Math.min(Math.max(r.h + dh, 1), PLAN_ROWS - r.y);
  return { ...r, w, h };
}

// ---- Layout editing -------------------------------------------------------

export type EditMode = 'move' | 'resize';

/** Pointer offset in pixels -> whole cells, rounded (snaps once past half a cell). */
export function cellDelta(dxPx: number, dyPx: number, cellW: number, cellH: number): [number, number] {
  const c = cellW > 0 ? Math.round(dxPx / cellW) : 0;
  const r = cellH > 0 ? Math.round(dyPx / cellH) : 0;
  return [c + 0, r + 0]; // + 0 turns -0 into 0
}

/** The grid cell under a point, or null when the point is outside the grid box. */
export function cellAt(px: number, py: number, box: { left: number; top: number; width: number; height: number }): { col: number; row: number } | null {
  const fx = (px - box.left) / box.width;
  const fy = (py - box.top) / box.height;
  if (!(fx >= 0 && fx < 1 && fy >= 0 && fy < 1)) return null;
  return { col: Math.floor(fx * PLAN_COLS), row: Math.floor(fy * PLAN_ROWS) };
}

/** The rect a drag from `start` proposes: moved, or resized from the bottom-right corner; always on the grid. */
export function dragRect(start: Rect, mode: EditMode, dCols: number, dRows: number): Rect {
  return mode === 'move' ? moveRect(start, dCols, dRows) : resizeRect(start, dCols, dRows);
}

/** Arrow keys move the focused room one cell; with Shift they resize it. */
export function editKey(key: string, shift: boolean): { mode: EditMode; dx: number; dy: number } | null {
  const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const v = d[key];
  return v ? { mode: shift ? 'resize' : 'move', dx: v[0], dy: v[1] } : null;
}

export interface Placement { ok: boolean; outside: boolean; blockers: string[] }

/** Can room `id` take `rect`? Names the other placed rooms in the way. */
export function checkPlacement(rect: Rect, id: string, rooms: PlanRoom[]): Placement {
  const outside = !inBounds(rect);
  const blockers = rooms.filter(r => r.id !== id && r.rect && overlaps(rect, r.rect)).map(r => r.name);
  return { ok: !outside && !blockers.length, outside, blockers };
}

/** Why a placement is blocked, in words ("Overlaps Hall and Kitchen"); '' when it is fine. */
export function blockedNote(p: Placement): string {
  if (p.ok) return '';
  if (p.outside) return 'Outside the plan';
  const n = p.blockers;
  return 'Overlaps ' + (n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0]);
}

export function withRect(rooms: PlanRoom[], id: string, rect: Rect | null): PlanRoom[] {
  return rooms.map(r => (r.id === id ? { ...r, rect } : r));
}

/** Where an unplaced room dropped on `cell` goes: 2 x 2 there (kept on the grid), else 1 x 1; the 2 x 2 if both are blocked. */
export function dropRect(cell: { col: number; row: number }, id: string, rooms: PlanRoom[]): Rect {
  const big = moveRect({ x: cell.col, y: cell.row, w: 2, h: 2 }, 0, 0);
  if (checkPlacement(big, id, rooms).ok) return big;
  const small = { x: cell.col, y: cell.row, w: 1, h: 1 };
  return checkPlacement(small, id, rooms).ok ? small : big;
}

/** First free spot for a room added without dragging: 2 x 2, else 1 x 1; null when the plan is full. */
export function freeSpotFor(rooms: PlanRoom[]): Rect | null {
  const taken = rooms.flatMap(r => (r.rect ? [r.rect] : []));
  return findFreeSpot(2, 2, taken) ?? findFreeSpot(1, 1, taken);
}

/** Body for PUT /SubAccount/layout: every placed room. Unplaced rooms are left out (the API cannot clear a position). */
export function layoutBody(rooms: PlanRoom[]): { id: string; x: number; y: number; w: number; h: number }[] {
  return rooms.flatMap(r => (r.rect ? [{ id: r.id, ...r.rect }] : []));
}
