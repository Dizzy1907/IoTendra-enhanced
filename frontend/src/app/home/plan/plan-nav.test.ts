import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestRoom } from './plan-nav.ts';
import { resolveLayout, DEFAULT_LAYOUT } from './plan-layout.ts';

const rooms = resolveLayout(Object.keys(DEFAULT_LAYOUT).map(name => ({ id: name, name }))).placed;

test('arrows move to the neighbouring room on the default plan', () => {
    assert.equal(nearestRoom(rooms, 'Garage', 'ArrowRight'), 'Hall');
    assert.equal(nearestRoom(rooms, 'Hall', 'ArrowRight'), 'Kitchen');
    assert.equal(nearestRoom(rooms, 'Garage', 'ArrowDown'), 'Corridor');
    assert.equal(nearestRoom(rooms, 'Corridor', 'ArrowDown'), 'Kids Room');
    assert.equal(nearestRoom(rooms, 'Kitchen', 'ArrowDown'), 'Bathroom');
    assert.equal(nearestRoom(rooms, 'Bathroom', 'ArrowLeft'), 'Parent Bedroom');
    assert.equal(nearestRoom(rooms, 'Kids Room', 'ArrowUp'), 'Corridor');
});

test('stays put at the edge and ignores other keys', () => {
    assert.equal(nearestRoom(rooms, 'Garage', 'ArrowLeft'), 'Garage');
    assert.equal(nearestRoom(rooms, 'Garage', 'ArrowUp'), 'Garage');
    assert.equal(nearestRoom(rooms, 'Garage', 'Enter'), null);
});

test('Home and End jump to first and last room in reading order', () => {
    assert.equal(nearestRoom(rooms, 'Bathroom', 'Home'), 'Garage');
    assert.equal(nearestRoom(rooms, 'Garage', 'End'), 'Parent Bedroom');
});

test('no current room starts at the first one', () => {
    assert.equal(nearestRoom(rooms, null, 'ArrowRight'), 'Garage');
    assert.equal(nearestRoom([], null, 'ArrowRight'), null);
});
