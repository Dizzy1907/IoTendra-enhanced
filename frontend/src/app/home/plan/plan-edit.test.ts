import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type PlanRoom, blockedNote, cellDelta, cellAt, checkPlacement, dragRect, dropRect, editKey, freeSpotFor, layoutBody, withRect,
} from './plan-layout.ts';

const room = (id: string, name: string, x: number, y: number, w: number, h: number): PlanRoom => ({ id, name, rect: { x, y, w, h } });
const ROOMS: PlanRoom[] = [
  room('g', 'Garage', 0, 0, 4, 3),
  room('h', 'Hall', 4, 0, 4, 3),
  room('k', 'Kitchen', 8, 0, 4, 4),
  { id: 'u', name: 'Study', rect: null },
];

test('cellDelta rounds pixel offsets to whole cells', () => {
  assert.deepEqual(cellDelta(0, 0, 50, 40), [0, 0]);
  assert.deepEqual(cellDelta(24, 19, 50, 40), [0, 0]);
  assert.deepEqual(cellDelta(26, 21, 50, 40), [1, 1]);
  assert.deepEqual(cellDelta(-130, -90, 50, 40), [-3, -2]);
});

test('cellDelta with zero-sized cells is no move', () => {
  assert.deepEqual(cellDelta(100, 100, 0, 0), [0, 0]);
});

test('cellAt maps a point inside the box to a cell, null outside', () => {
  const box = { left: 100, top: 50, width: 600, height: 400 }; // 50 x 50 cells
  assert.deepEqual(cellAt(100, 50, box), { col: 0, row: 0 });
  assert.deepEqual(cellAt(175, 160, box), { col: 1, row: 2 });
  assert.deepEqual(cellAt(699.9, 449.9, box), { col: 11, row: 7 });
  assert.equal(cellAt(99, 60, box), null);
  assert.equal(cellAt(300, 450, box), null);
});

test('dragRect moves clamped to the grid and resizes from the corner', () => {
  const r = { x: 2, y: 2, w: 3, h: 2 };
  assert.deepEqual(dragRect(r, 'move', 1, -1), { x: 3, y: 1, w: 3, h: 2 });
  assert.deepEqual(dragRect(r, 'move', 20, 20), { x: 9, y: 6, w: 3, h: 2 });
  assert.deepEqual(dragRect(r, 'resize', -5, 1), { x: 2, y: 2, w: 1, h: 3 });
  assert.deepEqual(dragRect(r, 'resize', 30, 30), { x: 2, y: 2, w: 10, h: 6 });
});

test('editKey: arrows move, Shift+arrows resize, other keys ignored', () => {
  assert.deepEqual(editKey('ArrowLeft', false), { mode: 'move', dx: -1, dy: 0 });
  assert.deepEqual(editKey('ArrowDown', false), { mode: 'move', dx: 0, dy: 1 });
  assert.deepEqual(editKey('ArrowRight', true), { mode: 'resize', dx: 1, dy: 0 });
  assert.deepEqual(editKey('ArrowUp', true), { mode: 'resize', dx: 0, dy: -1 });
  assert.equal(editKey('Enter', false), null);
  assert.equal(editKey('a', true), null);
});

test('checkPlacement ignores the room itself and names the rooms in the way', () => {
  assert.deepEqual(checkPlacement({ x: 0, y: 0, w: 4, h: 3 }, 'g', ROOMS), { ok: true, outside: false, blockers: [] });
  assert.deepEqual(checkPlacement({ x: 1, y: 0, w: 4, h: 3 }, 'g', ROOMS), { ok: false, outside: false, blockers: ['Hall'] });
  assert.deepEqual(checkPlacement({ x: 3, y: 2, w: 6, h: 1 }, 'u', ROOMS), { ok: false, outside: false, blockers: ['Garage', 'Hall', 'Kitchen'] });
  assert.deepEqual(checkPlacement({ x: 0, y: 3, w: 4, h: 3 }, 'u', ROOMS), { ok: true, outside: false, blockers: [] });
});

test('checkPlacement flags rects outside the grid', () => {
  assert.deepEqual(checkPlacement({ x: 10, y: 6, w: 3, h: 2 }, 'u', ROOMS), { ok: false, outside: true, blockers: [] });
});

test('blockedNote says why in words', () => {
  assert.equal(blockedNote({ ok: true, outside: false, blockers: [] }), '');
  assert.equal(blockedNote({ ok: false, outside: true, blockers: [] }), 'Outside the plan');
  assert.equal(blockedNote({ ok: false, outside: false, blockers: ['Hall'] }), 'Overlaps Hall');
  assert.equal(blockedNote({ ok: false, outside: false, blockers: ['Hall', 'Kitchen'] }), 'Overlaps Hall and Kitchen');
  assert.equal(blockedNote({ ok: false, outside: false, blockers: ['A', 'B', 'C'] }), 'Overlaps A, B and C');
});

test('withRect replaces one room rect and leaves the rest untouched', () => {
  const next = withRect(ROOMS, 'u', { x: 0, y: 3, w: 2, h: 2 });
  assert.deepEqual(next[3].rect, { x: 0, y: 3, w: 2, h: 2 });
  assert.equal(next[0], ROOMS[0]);
  assert.equal(ROOMS[3].rect, null);
});

test('dropRect puts a 2 x 2 room at the cell, clamped, else 1 x 1, else the blocked 2 x 2', () => {
  assert.deepEqual(dropRect({ col: 1, row: 4 }, 'u', ROOMS), { x: 1, y: 4, w: 2, h: 2 });
  assert.deepEqual(dropRect({ col: 11, row: 7 }, 'u', ROOMS), { x: 10, y: 6, w: 2, h: 2 });
  // A 2 x 2 at (7,3) would cover a Kitchen cell, so the room drops in as 1 x 1.
  assert.deepEqual(dropRect({ col: 7, row: 3 }, 'u', ROOMS), { x: 7, y: 3, w: 1, h: 1 });
  assert.deepEqual(dropRect({ col: 5, row: 1 }, 'u', ROOMS), { x: 5, y: 1, w: 2, h: 2 });
});

test('freeSpotFor finds 2 x 2 first, then 1 x 1, else null', () => {
  assert.deepEqual(freeSpotFor(ROOMS), { x: 0, y: 3, w: 2, h: 2 });
  const full: PlanRoom[] = [room('a', 'A', 0, 0, 12, 8)];
  assert.equal(freeSpotFor(full), null);
  const oneCell: PlanRoom[] = [room('a', 'A', 0, 0, 12, 7), room('b', 'B', 0, 7, 11, 1)];
  assert.deepEqual(freeSpotFor(oneCell), { x: 11, y: 7, w: 1, h: 1 });
});

test('layoutBody sends every placed room and skips unplaced ones', () => {
  assert.deepEqual(layoutBody(ROOMS), [
    { id: 'g', x: 0, y: 0, w: 4, h: 3 },
    { id: 'h', x: 4, y: 0, w: 4, h: 3 },
    { id: 'k', x: 8, y: 0, w: 4, h: 4 },
  ]);
});
