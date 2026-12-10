import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PlanRoom, checkPlacement, labelBox, layoutBody, outlinePath, resolveLayout, toggleSquare } from './plan-layout.ts';

const room = (id: string, name: string, x: number, y: number, w: number, h: number, cells: string | null = null): PlanRoom => ({ id, name, rect: { x, y, w, h }, cells });

test('clicking a square next to a room grows it into a new shape', () => {
  const a = room('a', 'A', 0, 0, 2, 2);
  const r = toggleSquare(a, 2, 0, [a]);
  assert.ok(r.ok);
  if (r.ok) {
    assert.deepEqual(r.rect, { x: 0, y: 0, w: 3, h: 2 });
    assert.equal(r.cells, '111110'); // row 1 = 3 squares, row 2 = 2 squares: an L
  }
});

test('a square that does not touch the room, or belongs to another room, is refused', () => {
  const a = room('a', 'A', 0, 0, 2, 2);
  const b = room('b', 'B', 2, 0, 2, 2);
  assert.equal(toggleSquare(a, 5, 5, [a, b]).ok, false);
  const r = toggleSquare(a, 2, 0, [a, b]);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.note, /belongs to B/);
  // 11 is the last column of a row: the square in column 0 of the next row is not next to it.
  assert.equal(toggleSquare(room('c', 'C', 10, 0, 2, 1), 0, 1, [room('c', 'C', 10, 0, 2, 1)]).ok, false);
});

test('removing a square may not split the room or empty it', () => {
  const bar = room('a', 'A', 0, 0, 3, 1);
  const split = toggleSquare(bar, 1, 0, [bar]);
  assert.equal(split.ok, false);
  const one = room('b', 'B', 0, 0, 1, 1);
  assert.equal(toggleSquare(one, 0, 0, [one]).ok, false);
  const end = toggleSquare(bar, 2, 0, [bar]);
  assert.ok(end.ok);
  if (end.ok) assert.deepEqual([end.rect.w, end.cells], [2, null]); // back to a plain box
});

test('rooms may sit in the notch of an L-shaped room, and the box alone does not block', () => {
  const l = room('l', 'L', 0, 0, 2, 2, '1110'); // 11 / 10
  const small = room('s', 'S', 1, 1, 1, 1);
  assert.equal(checkPlacement(small.rect!, 's', [l, small]).ok, true);
  assert.equal(checkPlacement({ x: 0, y: 1, w: 1, h: 1 }, 's', [l, small]).ok, false);
});

test('saved shapes come back from the server, bad ones fall back to the whole box', () => {
  const { placed } = resolveLayout([
    { id: 'a', name: 'A', planX: 0, planY: 0, planW: 2, planH: 2, planCells: '1110' },
    { id: 'b', name: 'B', planX: 4, planY: 4, planW: 2, planH: 2, planCells: 'nope' },
  ]);
  assert.equal(placed[0].cells, '1110');
  assert.equal(placed[1].cells, null);
  assert.deepEqual(layoutBody(placed).map(b => b.cells), ['1110', undefined]);
});

test('the outline of an L has six corners, and the name goes in its biggest block', () => {
  assert.equal(outlinePath({ x: 0, y: 0, w: 2, h: 2 }, '1110'), 'M0 0 L2 0 L2 1 L1 1 L1 2 L0 2 Z');
  assert.deepEqual(labelBox({ x: 0, y: 0, w: 3, h: 2 }, '111110'), { x: 0, y: 0, w: 2, h: 2 });
});
