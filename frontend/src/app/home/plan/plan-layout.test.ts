import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LAYOUT, canPlace, findFreeSpot, inBounds, moveRect, overlaps, resizeRect, resolveLayout,
} from './plan-layout.ts';

const NAMES = ['Garage', 'Hall', 'Kitchen', 'Corridor', 'Kids Room', 'Parent Bedroom', 'Bathroom'];
const defaults = () => NAMES.map((name, i) => ({ id: String(i), name }));

test('default rooms with null positions get the spec rects', () => {
  const { placed, unplaced } = resolveLayout(
    defaults().map(r => ({ ...r, planX: null, planY: null, planW: null, planH: null })));
  assert.equal(placed.length, 7);
  assert.equal(unplaced.length, 0);
  for (const p of placed) assert.deepEqual(p.rect, DEFAULT_LAYOUT[p.name]);
  assert.deepEqual(placed[0].rect, { x: 0, y: 0, w: 4, h: 3 });
  assert.deepEqual(placed[6].rect, { x: 8, y: 4, w: 4, h: 4 });
});

test('names match case-insensitively', () => {
  const { placed } = resolveLayout([{ id: 'a', name: 'KIDS room' }]);
  assert.deepEqual(placed[0].rect, { x: 0, y: 5, w: 4, h: 3 });
});

test('saved rect wins over default', () => {
  const { placed } = resolveLayout([{ id: 'a', name: 'Garage', planX: 2, planY: 2, planW: 3, planH: 2 }]);
  assert.deepEqual(placed[0].rect, { x: 2, y: 2, w: 3, h: 2 });
});

test('out of bounds saved rect falls back to default', () => {
  const { placed } = resolveLayout([{ id: 'a', name: 'Garage', planX: 10, planY: 0, planW: 4, planH: 2 }]);
  assert.deepEqual(placed[0].rect, DEFAULT_LAYOUT['Garage']);
});

test('two rooms saving the same rect never overlap', () => {
  const s = { planX: 0, planY: 0, planW: 4, planH: 3 };
  const { placed } = resolveLayout([
    { id: 'a', name: 'Garage', ...s },
    { id: 'b', name: 'Hall', ...s },
  ]);
  assert.equal(placed.length, 2);
  assert.deepEqual(placed[0].rect, { x: 0, y: 0, w: 4, h: 3 });
  assert.deepEqual(placed[1].rect, DEFAULT_LAYOUT['Hall']);
  assert.ok(!overlaps(placed[0].rect!, placed[1].rect!));
});

test('an extra room gets a free spot (default grid is full, so Bathroom is absent)', () => {
  const { placed, unplaced } = resolveLayout([...defaults().slice(0, 6), { id: 'x', name: 'Office' }]);
  assert.equal(placed.length, 7);
  assert.equal(unplaced.length, 0);
  const office = placed[6].rect!;
  assert.ok(inBounds(office));
  for (const p of placed.slice(0, 6)) assert.ok(!overlaps(office, p.rect!));
});

test('full grid leaves second room unplaced', () => {
  const { placed, unplaced } = resolveLayout([
    { id: 'a', name: 'Big', planX: 0, planY: 0, planW: 12, planH: 8 },
    { id: 'b', name: 'Small' },
  ]);
  assert.equal(placed.length, 1);
  assert.equal(unplaced.length, 1);
  assert.equal(unplaced[0].rect, null);
});

test('saved rects take priority over earlier rooms defaults', () => {
  const { placed } = resolveLayout([
    { id: 'a', name: 'Garage' },
    { id: 'b', name: 'Hall', planX: 0, planY: 0, planW: 4, planH: 3 },
  ]);
  assert.deepEqual(placed.find(p => p.id === 'b')!.rect, { x: 0, y: 0, w: 4, h: 3 });
  assert.ok(!overlaps(placed[0].rect!, placed[1].rect!));
});

test('moveRect clamps', () => {
  assert.equal(moveRect({ x: 11, y: 0, w: 1, h: 1 }, 1, 0).x, 11);
  assert.deepEqual(moveRect({ x: 1, y: 1, w: 2, h: 2 }, -5, -5), { x: 0, y: 0, w: 2, h: 2 });
  assert.deepEqual(moveRect({ x: 1, y: 1, w: 2, h: 2 }, 50, 50), { x: 10, y: 6, w: 2, h: 2 });
});

test('resizeRect clamps', () => {
  assert.equal(resizeRect({ x: 0, y: 0, w: 1, h: 1 }, -1, 0).w, 1);
  assert.deepEqual(resizeRect({ x: 10, y: 6, w: 1, h: 1 }, 5, 5), { x: 10, y: 6, w: 2, h: 2 });
});

test('inBounds, overlaps, canPlace', () => {
  assert.ok(inBounds({ x: 0, y: 0, w: 12, h: 8 }));
  assert.ok(!inBounds({ x: -1, y: 0, w: 1, h: 1 }));
  assert.ok(!inBounds({ x: 0, y: 0, w: 0, h: 1 }));
  assert.ok(!inBounds({ x: 11, y: 0, w: 2, h: 1 }));
  assert.ok(!inBounds({ x: 0, y: 7, w: 1, h: 2 }));
  assert.ok(!inBounds({ x: 1, y: 0, w: Number.MAX_SAFE_INTEGER, h: 1 }));
  assert.ok(!overlaps({ x: 0, y: 0, w: 4, h: 3 }, { x: 4, y: 0, w: 4, h: 3 }));
  assert.ok(overlaps({ x: 0, y: 0, w: 4, h: 3 }, { x: 3, y: 2, w: 4, h: 3 }));
  assert.ok(canPlace({ x: 4, y: 0, w: 4, h: 3 }, [{ x: 0, y: 0, w: 4, h: 3 }]));
  assert.ok(!canPlace({ x: 3, y: 0, w: 4, h: 3 }, [{ x: 0, y: 0, w: 4, h: 3 }]));
});

test('findFreeSpot shrinks then gives up', () => {
  assert.deepEqual(findFreeSpot(4, 3, []), { x: 0, y: 0, w: 4, h: 3 });
  assert.equal(findFreeSpot(4, 3, [{ x: 0, y: 0, w: 12, h: 7 }]), null);
  assert.deepEqual(findFreeSpot(4, 3, [{ x: 0, y: 0, w: 12, h: 6 }]), { x: 0, y: 6, w: 3, h: 2 });
  assert.equal(findFreeSpot(4, 3, [{ x: 0, y: 0, w: 12, h: 8 }]), null);
});
