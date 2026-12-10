// Pure floor-plan layout logic. No runtime imports so Node can run it directly.

export const PLAN_COLS = 12;
export const PLAN_ROWS = 8;

export interface Rect { x: number; y: number; w: number; h: number }
/** `cells`: one '1' or '0' per square of the room's box, row by row ('1' = part of the room); missing = the whole box. */
export interface PlanRoom { id: string; name: string; rect: Rect | null; cells?: string | null }

export interface RoomInput {
  id: string;
  name: string;
  planX?: number | null;
  planY?: number | null;
  planW?: number | null;
  planH?: number | null;
  planCells?: string | null;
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
  return freeSpot(w, h, taken.map(rect => ({ rect })));
}

function savedRect(r: RoomInput): Rect | null {
  if (r.planX == null || r.planY == null || r.planW == null || r.planH == null) return null;
  return { x: r.planX, y: r.planY, w: r.planW, h: r.planH };
}

// ---- Shapes: a room is the squares marked in its box ------------------------

type Shape = { rect: Rect; cells?: string | null };

/** A usable shape string: right length, only 0 and 1, at least one square; otherwise the whole box is meant. */
function validCells(rect: Rect, cells: string | null | undefined): string | null {
  return cells && cells.length === rect.w * rect.h && /^[01]+$/.test(cells) && cells.includes('1') ? cells : null;
}

/** The squares a room covers, numbered column + row * PLAN_COLS. */
export function squares(rect: Rect, cells?: string | null): Set<number> {
  const mask = validCells(rect, cells);
  const out = new Set<number>();
  for (let i = 0; i < rect.w * rect.h; i++) {
    if (mask === null || mask[i] === '1') out.add(rect.x + (i % rect.w) + (rect.y + Math.floor(i / rect.w)) * PLAN_COLS);
  }
  return out;
}

export function shapesOverlap(a: Shape, b: Shape): boolean {
  if (!overlaps(a.rect, b.rect)) return false;
  if (!validCells(a.rect, a.cells) && !validCells(b.rect, b.cells)) return true;
  const sb = squares(b.rect, b.cells);
  for (const q of squares(a.rect, a.cells)) if (sb.has(q)) return true;
  return false;
}

function fits(s: Shape, taken: Shape[]): boolean {
  return inBounds(s.rect) && !taken.some(t => shapesOverlap(s, t));
}

function freeSpot(w: number, h: number, taken: Shape[]): Rect | null {
  const sizes = [[w, h], [4, 3], [3, 2], [2, 2]];
  for (const [sw, sh] of sizes) {
    for (let y = 0; y < PLAN_ROWS; y++) {
      for (let x = 0; x < PLAN_COLS; x++) {
        const r = { x, y, w: sw, h: sh };
        if (fits({ rect: r }, taken)) return r;
      }
    }
  }
  return null;
}

export function resolveLayout(rooms: RoomInput[]): { placed: PlanRoom[]; unplaced: PlanRoom[] } {
  const rects: (Rect | null)[] = rooms.map(() => null);
  const masks: (string | null)[] = rooms.map(() => null);
  const taken: Shape[] = [];

  // Pass 1: saved rects win over anyone's default.
  rooms.forEach((room, i) => {
    const s = savedRect(room);
    if (!s) return;
    const cells = validCells(s, room.planCells);
    if (fits({ rect: s, cells }, taken)) { rects[i] = s; masks[i] = cells; taken.push({ rect: s, cells }); }
  });
  // Pass 2: default rect, else a free spot.
  rooms.forEach((room, i) => {
    if (rects[i]) return;
    const d = DEFAULTS_BY_LOWER[room.name.trim().toLowerCase()];
    const r = d && fits({ rect: d }, taken) ? { ...d } : freeSpot(4, 3, taken);
    if (r) { rects[i] = r; taken.push({ rect: r }); }
  });

  const placed: PlanRoom[] = [];
  const unplaced: PlanRoom[] = [];
  rooms.forEach((room, i) => {
    const pr: PlanRoom = { id: room.id, name: room.name, rect: rects[i], cells: masks[i] };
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
export function checkPlacement(rect: Rect, id: string, rooms: PlanRoom[], cells?: string | null): Placement {
  const outside = !inBounds(rect);
  const blockers = rooms.filter(r => r.id !== id && r.rect && shapesOverlap({ rect, cells }, { rect: r.rect, cells: r.cells })).map(r => r.name);
  return { ok: !outside && !blockers.length, outside, blockers };
}

/** Why a placement is blocked, in words ("Overlaps Hall and Kitchen"); '' when it is fine. */
export function blockedNote(p: Placement): string {
  if (p.ok) return '';
  if (p.outside) return 'Outside the plan';
  const n = p.blockers;
  return 'Overlaps ' + (n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0]);
}

export function withRect(rooms: PlanRoom[], id: string, rect: Rect | null, cells: string | null = null): PlanRoom[] {
  return rooms.map(r => (r.id === id ? { ...r, rect, cells } : r));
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
  const taken = rooms.flatMap(r => (r.rect ? [{ rect: r.rect, cells: r.cells }] : []));
  return freeSpot(2, 2, taken) ?? freeSpot(1, 1, taken);
}

/** Body for PUT /SubAccount/layout: every placed room. Unplaced rooms are left out (the API cannot clear a position). */
export function layoutBody(rooms: PlanRoom[]): { id: string; x: number; y: number; w: number; h: number; cells?: string }[] {
  return rooms.flatMap(r => (r.rect ? [{ id: r.id, ...r.rect, ...(validCells(r.rect, r.cells) ? { cells: r.cells! } : {}) }] : []));
}

// ---- Reshaping by clicking squares ------------------------------------------

export type Reshape = { ok: true; rect: Rect; cells: string | null } | { ok: false; note: string };

/** A square was clicked while reshaping `room`: take it away from the room, or add it to the room. */
export function toggleSquare(room: PlanRoom, col: number, row: number, rooms: PlanRoom[]): Reshape {
  if (!room.rect) return { ok: false, note: 'This room is not on the plan.' };
  const mine = squares(room.rect, room.cells);
  const q = col + row * PLAN_COLS;
  if (mine.has(q)) {
    mine.delete(q);
    if (!mine.size) return { ok: false, note: 'A room needs at least one square.' };
    if (!connected(mine)) return { ok: false, note: 'The room would split in two.' };
  } else {
    const other = rooms.find(r => r.id !== room.id && r.rect && squares(r.rect, r.cells).has(q));
    if (other) return { ok: false, note: `That square belongs to ${other.name}.` };
    if (![q - 1, q + 1, q - PLAN_COLS, q + PLAN_COLS].some(n => mine.has(n) && Math.abs((n % PLAN_COLS) - col) <= 1)) {
      return { ok: false, note: 'A new square has to touch the room.' };
    }
    mine.add(q);
  }
  return fromSquares(mine);
}

function connected(set: Set<number>): boolean {
  const todo = [set.values().next().value as number];
  const seen = new Set(todo);
  while (todo.length) {
    const q = todo.pop()!;
    for (const n of [q - 1, q + 1, q - PLAN_COLS, q + PLAN_COLS]) {
      if (set.has(n) && Math.abs((n % PLAN_COLS) - (q % PLAN_COLS)) <= 1 && !seen.has(n)) { seen.add(n); todo.push(n); }
    }
  }
  return seen.size === set.size;
}

function fromSquares(set: Set<number>): Reshape {
  const cols = [...set].map(q => q % PLAN_COLS);
  const rows = [...set].map(q => Math.floor(q / PLAN_COLS));
  const x = Math.min(...cols), y = Math.min(...rows);
  const rect = { x, y, w: Math.max(...cols) - x + 1, h: Math.max(...rows) - y + 1 };
  let cells = '';
  for (let r = 0; r < rect.h; r++) for (let c = 0; c < rect.w; c++) cells += set.has(rect.x + c + (rect.y + r) * PLAN_COLS) ? '1' : '0';
  return { ok: true, rect, cells: cells.includes('0') ? cells : null };
}

/** The outline of a shaped room as an SVG path in square units inside its own box (holes included). */
export function outlinePath(rect: Rect, cells: string | null | undefined): string {
  const mask = validCells(rect, cells);
  const has = (c: number, r: number) => c >= 0 && r >= 0 && c < rect.w && r < rect.h && (mask === null || mask[c + r * rect.w] === '1');
  // Every square edge that has no square on the other side, walked clockwise.
  const next = new Map<string, string[]>();
  const edge = (x1: number, y1: number, x2: number, y2: number) => {
    const k = `${x1},${y1}`;
    next.set(k, [...(next.get(k) ?? []), `${x2},${y2}`]);
  };
  for (let r = 0; r < rect.h; r++) {
    for (let c = 0; c < rect.w; c++) {
      if (!has(c, r)) continue;
      if (!has(c, r - 1)) edge(c, r, c + 1, r);
      if (!has(c + 1, r)) edge(c + 1, r, c + 1, r + 1);
      if (!has(c, r + 1)) edge(c + 1, r + 1, c, r + 1);
      if (!has(c - 1, r)) edge(c, r + 1, c, r);
    }
  }
  const parts: string[] = [];
  while (next.size) {
    const start = next.keys().next().value as string;
    const pts: string[] = [start];
    let cur = start;
    for (;;) {
      const outs = next.get(cur);
      if (!outs?.length) break;
      const to = outs.shift()!;
      if (!outs.length) next.delete(cur);
      if (to === start) break;
      pts.push(to);
      cur = to;
    }
    // Keep only the corners.
    const xy = pts.map(p => p.split(',').map(Number));
    const corners = xy.filter((p, i) => {
      const a = xy[(i + xy.length - 1) % xy.length], b = xy[(i + 1) % xy.length];
      return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
    });
    parts.push('M' + corners.map(p => p.join(' ')).join(' L') + ' Z');
  }
  return parts.join(' ');
}

/** The biggest plain rectangle inside the shape, in square units inside the room's box: where the name goes. */
export function labelBox(rect: Rect, cells: string | null | undefined): Rect {
  const mask = validCells(rect, cells);
  if (mask === null) return { x: 0, y: 0, w: rect.w, h: rect.h };
  let best: Rect = { x: 0, y: 0, w: 1, h: 1 };
  for (let y = 0; y < rect.h; y++) for (let x = 0; x < rect.w; x++) {
    for (let h = 1; y + h <= rect.h; h++) for (let w = 1; x + w <= rect.w; w++) {
      let full = true;
      for (let r = y; r < y + h && full; r++) for (let c = x; c < x + w; c++) if (mask[c + r * rect.w] !== '1') { full = false; break; }
      if (full && w * h > best.w * best.h) best = { x, y, w, h };
    }
  }
  return best;
}
