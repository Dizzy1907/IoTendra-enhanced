import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PaletteItem, search } from './palette-logic.ts';

const item = (id: string, group: PaletteItem['group'], label: string, hint?: string): PaletteItem => ({ id, group, label, hint, go: [] });
const all = [
  item('p1', 'Pages', 'Home'),
  item('p2', 'Pages', 'Settings'),
  item('r1', 'Rooms', 'Kitchen'),
  item('d1', 'Devices', 'Kitchen Ceiling Light 1', 'Kitchen'),
  item('d2', 'Devices', 'Hall Chandelier', 'Hall'),
  item('d3', 'Devices', 'Night Light', 'Kids Room'),
];

test('an empty search lists pages and rooms only', () => {
  assert.deepEqual(search(all, '').map(i => i.id), ['p1', 'p2', 'r1']);
});

test('starts-with beats a later word, and a room outranks a device of the same score', () => {
  assert.deepEqual(search(all, 'kit').map(i => i.id), ['r1', 'd1']);
  assert.deepEqual(search(all, 'light').map(i => i.id), ['d1', 'd3']);
});

test('the hint matches too, and nothing matching returns nothing', () => {
  assert.deepEqual(search(all, 'hall').map(i => i.id), ['d2']);
  assert.deepEqual(search(all, 'zzz'), []);
});
