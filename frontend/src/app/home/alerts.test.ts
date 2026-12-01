import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALARM_MAX_AGE_MS, isFreshAlarm, alarmState, safetyAlerts } from './alerts.ts';

const now = Date.parse('2026-11-30T12:00:00Z');
const ago = (ms: number) => new Date(now - ms).toISOString();

test('a triggered reading within 10 minutes alerts', () => {
    assert.equal(isFreshAlarm(1, ago(0), now), true);
    assert.equal(isFreshAlarm(1, ago(ALARM_MAX_AGE_MS), now), true);
});

test('an old reading does not alert, so an offline sensor goes quiet', () => {
    assert.equal(isFreshAlarm(1, ago(ALARM_MAX_AGE_MS + 1), now), false);
});

test('zero, missing or unreadable readings do not alert', () => {
    assert.equal(isFreshAlarm(0, ago(0), now), false);
    assert.equal(isFreshAlarm(undefined, ago(0), now), false);
    assert.equal(isFreshAlarm(1, undefined, now), false);
    assert.equal(isFreshAlarm(1, 'not a date', now), false);
});

test('a timestamp without a zone is read as UTC', () => {
    assert.equal(isFreshAlarm(1, '2026-11-30T11:55:00', now), true);
    assert.equal(isFreshAlarm(1, '2026-11-30T11:45:00', now), false);
});

test('a slightly future timestamp (clock skew) still alerts', () => {
    assert.equal(isFreshAlarm(1, ago(-30_000), now), true);
});

test('only a recent reading can say clear', () => {
    assert.equal(alarmState(0, ago(0), now), 'clear');
    assert.equal(alarmState(1, ago(0), now), 'on');
    assert.equal(alarmState(0, ago(ALARM_MAX_AGE_MS + 1), now), 'unknown');
    assert.equal(alarmState(1, ago(ALARM_MAX_AGE_MS + 1), now), 'unknown');
    assert.equal(alarmState(undefined, undefined, now), 'unknown');
});

test('fresh smoke and leak from other rooms are added once; old or clear ones are not', () => {
    const item = (deviceId: string, kind: 'smoke' | 'leak', value: number, age: number, room: string | null = 'Kitchen') =>
        ({ deviceId, deviceName: 'Sensor ' + deviceId, kind, room, value, timestamp: ago(age) });
    const mine = [{ id: 'a', kind: 'smoke' as const, place: 'Hall' }];
    const out = safetyAlerts(mine, [
        item('a', 'smoke', 1, 0), item('b', 'leak', 1, 0, null), item('c', 'smoke', 0, 0), item('d', 'smoke', 1, ALARM_MAX_AGE_MS + 1), item('e', 'smoke', 1, 0),
    ], now);
    assert.deepEqual(out, [
        { id: 'a', kind: 'smoke', place: 'Hall' },
        { id: 'b', kind: 'leak', place: 'Sensor b' },
        { id: 'e', kind: 'smoke', place: 'Kitchen' },
    ]);
});

