import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuery, datesInvalid, eventKind, eventSentence, readable } from './activity-logic.ts';

test('known events become sentences', () => {
  assert.equal(eventSentence('LOGIN_SUCCESS', 'ana'), 'ana signed in');
  assert.equal(eventSentence('LOGIN_FAILED', ''), 'Sign-in failed for Someone');
  assert.equal(eventSentence('ALARM_TRIGGERED', 'System'), 'An alarm went off');
});

test('events the backend writes', () => {
  assert.equal(eventSentence('USER_ACTIVATED', 'ana'), 'ana activated their account');
  assert.equal(eventSentence('STATUS_CHANGE', 'ana', 'Active: True'), 'Account enabled for ana');
  assert.equal(eventSentence('STATUS_CHANGE', 'ana', 'Active: False'), 'Account disabled for ana');
  assert.equal(eventSentence('STATUS_CHANGE', 'ana'), 'Account status changed for ana');
  assert.equal(eventSentence('SUBACCOUNT_ASSIGN', 'ana', 'Assigned to Home'), 'ana was assigned to a sub-account');
  assert.equal(eventSentence('LOGOUT', 'ana'), 'Logout');
});

test('unknown events fall back to readable words', () => {
  assert.equal(eventSentence('SENSOR_OFFLINE', 'x'), 'Sensor offline');
  assert.equal(readable('doorLeftOpen'), 'Door left open');
  assert.equal(readable(''), 'Unknown event');
});

test('event kind', () => {
  assert.equal(eventKind('LOGIN_FAILED'), 'alert');
  assert.equal(eventKind('USER_DELETED'), 'warning');
  assert.equal(eventKind('ROLE_CHANGE'), 'info');
});

test('query: no dates means no range', () => {
  const q = new URLSearchParams(buildQuery({ eventType: 'LOGOUT', user: ' bo ', from: '', to: '' }, new Date(), 200));
  assert.equal(q.get('from'), null);
  assert.equal(q.get('eventType'), 'LOGOUT');
  assert.equal(q.get('username'), 'bo');
  assert.equal(q.get('limit'), '200');
});

test('query: a single date still sends both ends', () => {
  const now = new Date(2026, 10, 30, 12);
  const a = new URLSearchParams(buildQuery({ eventType: '', user: '', from: '2026-11-01', to: '' }, now, 50));
  assert.equal(a.get('to'), now.toISOString());
  const b = new URLSearchParams(buildQuery({ eventType: '', user: '', from: '', to: '2026-11-02' }, now, 50));
  assert.equal(new Date(b.get('to')!).getTime(), new Date(2026, 10, 3).getTime() - 1);
  assert.equal(new Date(b.get('from')!).getTime(), 0);
});

test('reversed dates are invalid', () => {
  assert.equal(datesInvalid({ eventType: '', user: '', from: '2026-11-05', to: '2026-11-01' }), true);
  assert.equal(datesInvalid({ eventType: '', user: '', from: '', to: '2026-11-01' }), false);
});
