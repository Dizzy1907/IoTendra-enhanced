import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByRoom, boardValue, removeWarning } from './device-groups.ts';

test('no room first, rooms in order, empty rooms skipped', () => {
  const rooms = [{ id: 'a', name: 'Kitchen' }, { id: 'b', name: 'Hall' }, { id: 'c', name: 'Empty' }];
  const g = groupByRoom([{ subAccountId: 'b' }, {}, { subAccountId: 'a' }, { subAccountId: 'gone' }], rooms);
  assert.deepEqual(g.map(x => [x.title, x.devices.length]), [['No room', 2], ['Kitchen', 1], ['Hall', 1]]);
});

test('unknown sensors are listed first as needing setup', () => {
  const rooms = [{ id: 'a', name: 'Hall' }];
  const g = groupByRoom([{ subAccountId: 'a', type: 'Sensor' }, { type: 'Actuator' }, { type: 'Sensor' }, { type: 'Sensor', sensorType: 'Motion' }], rooms);
  assert.deepEqual(g.map(x => [x.title, x.devices.length]), [['New, needs setup', 1], ['No room', 2], ['Hall', 1]]);
});

test('board value and remove warning say exactly what matters', () => {
  assert.equal(boardValue({ type: 'Actuator', mqttTopic: 'home/commands/hall/door/1' }), 'Board address: hall/door/1');
  assert.equal(boardValue({ type: 'Sensor', mqttTopic: 'home/Hall PIR' }), 'Board sends "DeviceName": "Hall PIR"');
  const text = removeWarning('Lamp', { rules: ['Night'], scenes: ['Away'] });
  assert.match(text, /rules are deleted: Night\./);
  assert.match(text, /scenes: Away\./);
  assert.doesNotMatch(removeWarning('Lamp', { rules: [], scenes: [] }), /rules|scenes/);
});
