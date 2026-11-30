import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByRoom } from './device-groups.ts';

test('no room first, rooms in order, empty rooms skipped', () => {
  const rooms = [{ id: 'a', name: 'Kitchen' }, { id: 'b', name: 'Hall' }, { id: 'c', name: 'Empty' }];
  const g = groupByRoom([{ subAccountId: 'b' }, {}, { subAccountId: 'a' }, { subAccountId: 'gone' }], rooms);
  assert.deepEqual(g.map(x => [x.title, x.devices.length]), [['No room', 2], ['Kitchen', 1], ['Hall', 1]]);
});
