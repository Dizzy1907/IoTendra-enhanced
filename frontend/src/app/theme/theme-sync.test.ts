import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ThemeSync, type PrefsApi, type ThemeState } from './theme-prefs.ts';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function setup(api: Partial<PrefsApi>, initial: ThemeState = { mode: 'dark', accent: 'rose', colorblind: true }) {
  let state = initial;
  const warnings: unknown[] = [];
  const sync = new ThemeSync(
    { get: api.get ?? (() => Promise.resolve('{}')), put: api.put ?? (() => Promise.resolve(undefined)) },
    () => state,
    (msg: string) => warnings.push(msg),
  );
  return { sync, warnings, getState: () => state, setState: (s: ThemeState) => { state = s; } };
}

test('save merges the latest local state into the latest server blob and keeps unknown keys', async () => {
  const get = deferred<string>();
  const puts: unknown[] = [];
  const t = setup({ get: () => get.promise, put: async body => { puts.push(body); } });
  const saving = t.sync.save();
  t.setState({ mode: 'light', accent: 'sky', colorblind: false }); // changed while GET is in flight
  get.resolve('{"emailOnAlert":true,"quietHours":{"from":22},"darkMode":true,"themeMode":"dark"}');
  assert.equal(await saving, true);
  assert.deepEqual(puts, [{ emailOnAlert: true, quietHours: { from: 22 }, themeMode: 'light', accent: 'sky', colorblind: false }]);
  assert.equal(t.warnings.length, 0);
});

test('GET failure: no PUT, warning, local state kept', async () => {
  let putCalls = 0;
  const t = setup({ get: () => Promise.reject(new Error('offline')), put: async () => { putCalls++; } });
  const before = t.getState();
  assert.equal(await t.sync.save(), false);
  assert.equal(putCalls, 0);
  assert.equal(t.warnings.length, 1);
  assert.equal(t.getState(), before);
});

test('PUT failure: warning, local state kept', async () => {
  const t = setup({ put: () => Promise.reject(new Error('500')) });
  const before = t.getState();
  assert.equal(await t.sync.save(), false);
  assert.equal(t.warnings.length, 1);
  assert.equal(t.getState(), before);
});

test('saves run one after another (GET, PUT, GET, PUT)', async () => {
  const calls: string[] = [];
  const t = setup({
    get: async () => { calls.push('get'); await new Promise(r => setTimeout(r, 5)); return '{}'; },
    put: async () => { calls.push('put'); },
  });
  await Promise.all([t.sync.save(), t.sync.save()]);
  assert.deepEqual(calls, ['get', 'put', 'get', 'put']);
});

test('a failed save does not block the next one', async () => {
  let n = 0;
  const t = setup({ get: () => (n++ === 0 ? Promise.reject(new Error('x')) : Promise.resolve('{}')) });
  assert.equal(await t.sync.save(), false);
  assert.equal(await t.sync.save(), true);
});

test('login load returns the saved theme', async () => {
  const t = setup({ get: async () => '{"themeMode":"light","accent":"sage","colorblind":false}' });
  assert.deepEqual(await t.sync.loadForLogin(), { mode: 'light', accent: 'sage', colorblind: false });
});

test('login load honours legacy darkMode', async () => {
  const t = setup({ get: async () => '{"darkMode":true,"emailOnAlert":false}' });
  assert.equal((await t.sync.loadForLogin())?.mode, 'dark');
});

test('login load ignores a blob with no theme keys', async () => {
  const t = setup({ get: async () => '{"emailOnAlert":true}' });
  assert.equal(await t.sync.loadForLogin(), null);
});

test('login load is ignored if the theme was changed locally while it was in flight', async () => {
  const get = deferred<string>();
  const t = setup({ get: () => get.promise });
  const loading = t.sync.loadForLogin();
  t.sync.noteLocalChange();
  get.resolve('{"themeMode":"light"}');
  assert.equal(await loading, null);
});

test('an older login load is ignored once a newer one starts', async () => {
  const first = deferred<string>();
  const second = deferred<string>();
  const gets = [first, second];
  const t = setup({ get: () => gets.shift()!.promise });
  const a = t.sync.loadForLogin();
  const b = t.sync.loadForLogin();
  second.resolve('{"accent":"sky"}');
  first.resolve('{"accent":"rose"}');
  assert.equal(await a, null);
  assert.equal((await b)?.accent, 'sky');
});

test('login load GET failure: warning, null', async () => {
  const t = setup({ get: () => Promise.reject(new Error('401')) });
  assert.equal(await t.sync.loadForLogin(), null);
  assert.equal(t.warnings.length, 1);
});

import { createSerializer } from './theme-prefs.ts';
import { mergePrefs } from '../profile/notification-prefs.ts';

test('one queue: interleaved theme and notification saves keep both keys', async () => {
  let stored = '{"emailOnAlert":true}';
  const delay = (ms: number) => new Promise(r => setTimeout(r, ms));
  const api: PrefsApi = {
    get: async () => { await delay(10); return stored; },
    put: async body => { await delay(5); stored = JSON.stringify(body); },
  };
  const serialize = createSerializer();
  const state: ThemeState = { mode: 'dark', accent: 'sage', colorblind: true };
  const sync = new ThemeSync(api, () => state, () => {}, { serialize });
  const notify = (patch: Record<string, unknown>) =>
    serialize(async () => { const raw = await api.get(); await api.put(JSON.parse(mergePrefs(raw, patch))); });
  await Promise.all([sync.save(), notify({ notifyBySms: true }), notify({ tempUnit: 'F' }), sync.save()]);
  assert.deepEqual(JSON.parse(stored), { emailOnAlert: true, themeMode: 'dark', accent: 'sage', colorblind: true, notifyBySms: true, tempUnit: 'F' });
});

test('a failed job does not block the queue', async () => {
  const serialize = createSerializer();
  const order: string[] = [];
  const a = serialize(async () => { order.push('a'); throw new Error('x'); });
  const b = serialize(async () => { order.push('b'); return 1; });
  await assert.rejects(a);
  assert.equal(await b, 1);
  assert.deepEqual(order, ['a', 'b']);
});
