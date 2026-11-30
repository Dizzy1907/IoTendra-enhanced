import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rovingIndex, trapIndex } from './keys.ts';

test('arrows move forward and back, wrapping', () => {
  assert.equal(rovingIndex(0, 'ArrowRight', 3), 1);
  assert.equal(rovingIndex(2, 'ArrowRight', 3), 0);
  assert.equal(rovingIndex(2, 'ArrowDown', 3), 0);
  assert.equal(rovingIndex(0, 'ArrowLeft', 3), 2);
  assert.equal(rovingIndex(1, 'ArrowUp', 3), 0);
});

test('Home and End jump to the ends', () => {
  assert.equal(rovingIndex(1, 'Home', 4), 0);
  assert.equal(rovingIndex(1, 'End', 4), 3);
});

test('unhandled keys and empty groups give null', () => {
  assert.equal(rovingIndex(0, 'Tab', 3), null);
  assert.equal(rovingIndex(0, ' ', 3), null);
  assert.equal(rovingIndex(0, 'ArrowRight', 0), null);
});

test('no selection starts from the first option', () => {
  assert.equal(rovingIndex(-1, 'ArrowRight', 3), 1);
  assert.equal(rovingIndex(-1, 'ArrowLeft', 3), 2);
});

test('trap wraps at the ends only', () => {
  assert.equal(trapIndex(2, 3, false), 0);
  assert.equal(trapIndex(0, 3, true), 2);
  assert.equal(trapIndex(1, 3, false), null);
  assert.equal(trapIndex(1, 3, true), null);
});

test('trap pulls focus in from outside', () => {
  assert.equal(trapIndex(-1, 3, false), 0);
  assert.equal(trapIndex(-1, 3, true), 2);
  assert.equal(trapIndex(-1, 0, false), null);
});
