import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, fromIso, monthGrid, shown, toIso } from './date-grid.ts';

test('a month grid is six Monday-first weeks that include the whole month', () => {
  const g = monthGrid(2026, 11); // December 2026 starts on a Tuesday
  assert.equal(g.length, 42);
  assert.equal(g[0].iso, '2026-11-30');
  assert.equal(g[0].inMonth, false);
  assert.equal(g[1].iso, '2026-12-01');
  assert.equal(g.filter(c => c.inMonth).length, 31);
});

test('dates round-trip and bad text is refused', () => {
  assert.deepEqual(fromIso(toIso(2026, 11, 2)), { y: 2026, m: 11, d: 2 });
  assert.equal(fromIso('2026-02-31'), null);
  assert.equal(fromIso(''), null);
  assert.equal(shown('2026-12-02'), '2 Dec 2026');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
