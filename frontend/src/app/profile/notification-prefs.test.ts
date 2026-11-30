import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergePrefs, parseNotificationPrefs, DEFAULT_NOTIFICATIONS } from './notification-prefs.ts';

test('merge keeps theme and unknown keys', () => {
  const raw = JSON.stringify({ themeMode: 'dark', accent: 'sage', colorblind: true, emailOnAlert: false, notifications: true });
  const out = JSON.parse(mergePrefs(raw, { notifyBySms: true }));
  assert.deepEqual(out, { themeMode: 'dark', accent: 'sage', colorblind: true, emailOnAlert: false, notifications: true, notifyBySms: true });
});

test('merge tolerates empty or broken blobs', () => {
  assert.deepEqual(JSON.parse(mergePrefs(null, { a: 1 })), { a: 1 });
  assert.deepEqual(JSON.parse(mergePrefs('nope', { a: 1 })), { a: 1 });
  assert.deepEqual(JSON.parse(mergePrefs('[1]', { a: 1 })), { a: 1 });
});

test('parse falls back to defaults per key', () => {
  assert.deepEqual(parseNotificationPrefs(null), DEFAULT_NOTIFICATIONS);
  assert.deepEqual(parseNotificationPrefs('{"notifyBySms":true,"tempUnit":"F","notifications":"x"}'), {
    ...DEFAULT_NOTIFICATIONS, notifyBySms: true, tempUnit: 'F',
  });
});
