import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Note, stackItems, tierOf } from './notification-tier.ts';

const n = (id: string, type: Note['type'], title: string, message = ''): Note => ({ id, type, title, message, time: 'Now' });

test('smoke, leak and break-in alerts are critical; other alerts important; warnings notices; info is left off', () => {
  assert.equal(tierOf(n('1', 'alert', 'Smoke alarm')), 'critical');
  assert.equal(tierOf(n('2', 'alert', 'Garage door open', 'Water leak near the door')), 'critical');
  assert.equal(tierOf(n('3', 'alert', 'Temperature too high')), 'important');
  assert.equal(tierOf(n('4', 'warning', 'Sensor offline')), 'notice');
  assert.equal(tierOf(n('5', 'info', 'Scene ran')), 'info');
  assert.equal(tierOf(n('6', 'alert', 'Sensor offline', 'Light Sensor has sent nothing for 5 minutes.')), 'notice');
  assert.equal(tierOf(n('7', 'alert', 'Sensor offline', 'Smoke Hall has sent nothing for 5 minutes.')), 'critical');
});

test('the stack puts the most urgent first, keeps the order inside a tier, and drops info', () => {
  const out = stackItems([n('1', 'warning', 'Sensor offline'), n('2', 'info', 'Scene ran'), n('3', 'alert', 'Too hot'), n('4', 'alert', 'Smoke alarm'), n('5', 'alert', 'Too cold')]);
  assert.deepEqual(out.map(i => i.id), ['4', '3', '5', '1']);
});

test('several notices with one title become one card that names them', () => {
  const off = (id: string, who: string) => n(id, 'alert', 'Sensor offline', `${who} has sent nothing for 5 minutes.`);
  const out = stackItems([off('1', 'Light Sensor'), off('2', 'Motion Sensor'), off('3', 'Humidity Sensor'), off('4', 'Temp Sensor')]);
  assert.equal(out.length, 1);
  assert.equal(out[0].count, 4);
  assert.deepEqual(out[0].ids, ['1', '2', '3', '4']);
  assert.equal(out[0].key, 'Sensor offline');
  assert.match(out[0].message, /Light Sensor, Motion Sensor and 2 more/);
});

test('critical alarms with the same title are never merged', () => {
  const out = stackItems([n('1', 'alert', 'Smoke alarm', 'In Kitchen'), n('2', 'alert', 'Smoke alarm', 'In Garage')]);
  assert.equal(out.length, 2);
});

test('a repeated alarm shows once but remembers every id, so dismissing it clears them all', () => {
  const out = stackItems([n('alarm-1', 'alert', 'Smoke alarm', 'In Kitchen'), n('9', 'alert', 'Smoke alarm', 'In Kitchen'), n('8', 'alert', 'Smoke alarm', 'In Garage')]);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].ids, ['alarm-1', '9']);
});
