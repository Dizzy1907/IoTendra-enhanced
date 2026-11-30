import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseThemePrefs, mergeThemePrefs } from './theme-prefs.ts';

const defaults = { mode: 'system', accent: 'amber', colorblind: false };

test('null gives defaults', () => {
  assert.deepEqual(parseThemePrefs(null), defaults);
  assert.deepEqual(parseThemePrefs(undefined), defaults);
  assert.deepEqual(parseThemePrefs(''), defaults);
});

test('invalid JSON gives defaults', () => {
  assert.deepEqual(parseThemePrefs('not json'), defaults);
  assert.deepEqual(parseThemePrefs('42'), defaults);
  assert.deepEqual(parseThemePrefs('null'), defaults);
});

test('legacy darkMode is a fallback for mode', () => {
  assert.equal(parseThemePrefs('{"darkMode":true}').mode, 'dark');
  assert.equal(parseThemePrefs('{"darkMode":false}').mode, 'light');
  assert.equal(parseThemePrefs('{"darkMode":true,"themeMode":"system"}').mode, 'system');
});

test('known values round-trip', () => {
  assert.deepEqual(
    parseThemePrefs('{"themeMode":"light","accent":"sky","colorblind":true}'),
    { mode: 'light', accent: 'sky', colorblind: true },
  );
});

test('unknown values fall back', () => {
  assert.equal(parseThemePrefs('{"accent":"neon"}').accent, 'amber');
  assert.equal(parseThemePrefs('{"themeMode":"sepia"}').mode, 'system');
  assert.equal(parseThemePrefs('{"colorblind":"yes"}').colorblind, false);
});

test('merge keeps other keys, replaces theme keys, drops darkMode', () => {
  const out = JSON.parse(mergeThemePrefs('{"emailOnAlert":true,"darkMode":false}', { mode: 'dark', accent: 'rose', colorblind: true }));
  assert.deepEqual(out, { emailOnAlert: true, themeMode: 'dark', accent: 'rose', colorblind: true });
});

test('merge onto empty or broken input', () => {
  const state = { mode: 'system', accent: 'sage', colorblind: false } as const;
  assert.deepEqual(JSON.parse(mergeThemePrefs(null, state)), { themeMode: 'system', accent: 'sage', colorblind: false });
  assert.deepEqual(JSON.parse(mergeThemePrefs('oops', state)), { themeMode: 'system', accent: 'sage', colorblind: false });
});
