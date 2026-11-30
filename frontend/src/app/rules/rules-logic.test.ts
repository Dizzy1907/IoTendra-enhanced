import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCondition, ruleSentence, methodsText, methodsOf, draftFromRule, draftErrors, isDetectionSensor, actionOf, emptyDraft, ruleName, buildStored, isCustomCondition, serializeCondition, conditionTouched } from './rules-logic.ts';

const params = (m: string[]) => JSON.stringify({ notificationMethods: m });

test('parseCondition reads operators, no_data and spike', () => {
  assert.deepEqual(parseCondition('Value > 30'), { kind: 'threshold', operator: '>', value: 30 });
  assert.equal(parseCondition('Value >= 30').operator, '>=');
  assert.equal(parseCondition('Value <= 2.5').value, 2.5);
  assert.equal(parseCondition('Value < 10').operator, '<');
  assert.equal(parseCondition('Value = 1').operator, '=');
  assert.equal(parseCondition('NoData > 5').kind, 'no_data');
  assert.equal(parseCondition('SpikePercent > 20').kind, 'spike');
  assert.equal(parseCondition('').value, 25);
});

test('threshold sentences for every operator', () => {
  const base = { triggerDevice: 'Kitchen temperature', actionDevice: 'System', action: 'SystemAlert', actionParameters: params(['email']) };
  assert.equal(ruleSentence({ ...base, condition: 'Value > 30' }), 'If Kitchen temperature is above 30, notify by email');
  assert.equal(ruleSentence({ ...base, condition: 'Value < 30' }), 'If Kitchen temperature is below 30, notify by email');
  assert.equal(ruleSentence({ ...base, condition: 'Value = 30' }), 'If Kitchen temperature is exactly 30, notify by email');
  assert.equal(ruleSentence({ ...base, condition: 'Value >= 30' }), 'If Kitchen temperature is at least 30, notify by email');
  assert.equal(ruleSentence({ ...base, condition: 'Value <= 30' }), 'If Kitchen temperature is at most 30, notify by email');
});

test('detection sensors read as triggered', () => {
  assert.equal(ruleSentence({ triggerDevice: 'Hall motion', condition: 'Value > 0', action: 'SystemAlert' }), 'If Hall motion is triggered, notify in the app');
});

test('no_data and spike sentences', () => {
  assert.equal(ruleSentence({ triggerDevice: 'Motion Sensor', condition: 'NoData > 5', action: 'sensor_offline' }), 'If Motion Sensor sends no data for 5 minutes, notify in the app');
  assert.equal(ruleSentence({ triggerDevice: 'X', condition: 'NoData > 1', action: 'SystemAlert' }), 'If X sends no data for 1 minute, notify in the app');
  assert.equal(
    ruleSentence({ triggerDevice: 'Humidity', condition: 'SpikePercent > 20', action: 'SystemAlert', actionParameters: params(['sms']) }),
    'If Humidity changes by more than 20% at once, notify by text message',
  );
});

test('each notification method and combinations', () => {
  assert.equal(methodsText(['email']), 'by email');
  assert.equal(methodsText(['sms']), 'by text message');
  assert.equal(methodsText(['web']), 'in the app');
  assert.equal(methodsText([]), 'in the app');
  assert.equal(methodsText(['web', 'sms', 'email']), 'by email, by text message and in the app');
  assert.deepEqual(methodsOf('not json'), []);
  assert.deepEqual(methodsOf(params(['Email', 'pigeon'])), ['email']);
});

test('device actions and legacy spellings', () => {
  const r = { triggerDevice: 'Light Sensor', condition: 'Value < 250', actionDevice: 'Hall Chandelier' };
  assert.equal(ruleSentence({ ...r, action: 'TurnOn' }), 'If Light Sensor is below 250, turn on Hall Chandelier');
  assert.equal(ruleSentence({ ...r, action: 'turn_off' }), 'If Light Sensor is below 250, turn off Hall Chandelier');
  assert.equal(actionOf('ON'), 'turn_on');
  assert.equal(actionOf('weird'), 'other');
});

test('missing device names fall back to plain words', () => {
  assert.equal(ruleSentence({ triggerDevice: '', condition: 'Value > 3', action: 'TurnOn', actionDevice: 'System' }), 'If a sensor is above 3, turn on a device');
  assert.equal(ruleSentence({ triggerDevice: null, condition: null, action: null }), 'If a sensor is above 25, do nothing');
});

test('draftFromRule, draftErrors and ruleName', () => {
  const d = draftFromRule({ name: 'n', triggerDevice: 'Temp', condition: 'Value <= 12', action: 'TurnOff', actionDevice: 'Fan', isActive: false });
  assert.equal(d.action, 'turn_off');
  assert.equal(d.actionDevice, 'Fan');
  assert.equal(d.operator, '<=');
  assert.equal(d.threshold, 12);
  assert.equal(d.isActive, false);
  assert.deepEqual(draftErrors(d, false), {});
  const e = draftErrors(emptyDraft(), false);
  assert.ok(e.trigger && e.threshold);
  assert.equal(draftErrors({ ...emptyDraft(), triggerDevice: 'Motion' }, true).threshold, undefined);
  assert.ok(draftErrors({ ...d, actionDevice: '' }, false).actionDevice);
  assert.ok(draftErrors({ ...emptyDraft(), triggerDevice: 'a', threshold: 1, methods: [] }, false).methods);
  assert.equal(isDetectionSensor('Garage Motion Sensor'), true);
  assert.equal(isDetectionSensor('Temperature Sensor'), false);
  assert.equal(ruleName({ ...d, name: '  ' }, 'If x'), 'If x');
  assert.equal(ruleName({ ...d, name: ' Mine ' }, 'If x'), 'Mine');
});

const stored = (o: Record<string, string>) => ({ triggerDevice: 'Temperature Sensor', condition: 'Value > 30', action: 'SystemAlert', actionDevice: 'System', actionParameters: '{"notificationMethods":["email"]}', ...o });

test('an unchanged draft saves exactly what was stored', () => {
  for (const o of [
    stored({}),
    stored({ condition: 'Value > 30 && Value < 50' }),
    stored({ condition: 'temp > 25 AND humidity > 60' }),
    stored({ condition: 'Value >= 1', triggerDevice: 'Hall Motion' }),
    stored({ triggerDevice: 'Water Temperature', condition: 'Value < 12' }),
    stored({ action: 'sensor_offline', actionDevice: 'SystemAlert', condition: 'NoData > 5', actionParameters: '{"deviceName": "X", "maxInactiveMinutes": 5}' }),
    stored({ action: 'turn_on', actionDevice: 'Fan', actionParameters: '{}' }),
    stored({ action: 'ON', actionDevice: 'Fan', actionParameters: '' }),
  ]) {
    const d = draftFromRule({ ...o, name: 'n' });
    const out = buildStored(d, o, isDetectionSensor(d.triggerDevice));
    assert.equal(out.condition, o.condition);
    assert.equal(out.action, o.action);
    assert.equal(out.actionDevice, o.actionDevice);
    assert.equal(out.actionParameters, o.actionParameters);
  }
});

test('custom conditions are detected and survive until the trigger fields change', () => {
  assert.equal(isCustomCondition('Value > 30'), false);
  assert.equal(isCustomCondition('Value  >  30'), false);
  assert.equal(isCustomCondition('NoData > 5'), false);
  assert.equal(isCustomCondition('Value > 30 && Value < 50'), true);
  assert.match(ruleSentence({ triggerDevice: 'T', condition: 'Value > 30 && Value < 50', action: 'SystemAlert' }), /meets "Value > 30 && Value < 50"/);
  const o = stored({ condition: 'Value > 30 && Value < 50' });
  const d = draftFromRule(o);
  assert.equal(conditionTouched(d, o), false);
  const edited = { ...d, threshold: 40 };
  assert.equal(conditionTouched(edited, o), true);
  assert.equal(buildStored(edited, o, false).condition, serializeCondition('threshold', '>', 40));
});

test('switching to notify drops the old device action', () => {
  const o = stored({ action: 'TurnOn', actionDevice: 'Fan', actionParameters: '{}' });
  const d = { ...draftFromRule(o), action: 'notify' as const, actionDevice: '', methods: ['email' as const] };
  const out = buildStored(d, o, false);
  assert.equal(out.action, 'SystemAlert');
  assert.equal(out.actionDevice, 'System');
  assert.deepEqual(JSON.parse(out.actionParameters), { notificationMethods: ['email'] });
});

test('parameters merge keeps other keys and only touches notificationMethods', () => {
  const o = stored({ actionParameters: '{"deviceName":"X","notificationMethods":["email"],"extra":1}' });
  const d = { ...draftFromRule(o), methods: ['email' as const, 'sms' as const] };
  const out = buildStored(d, o, false);
  assert.deepEqual(JSON.parse(out.actionParameters), { deviceName: 'X', notificationMethods: ['email', 'sms'], extra: 1 });
  assert.equal(out.action, 'SystemAlert');
  // switching notify to turn off clears the methods but keeps the rest
  const off = buildStored({ ...draftFromRule(o), action: 'turn_off', actionDevice: 'Fan' }, o, false);
  assert.equal(off.action, 'TurnOff');
  assert.deepEqual(JSON.parse(off.actionParameters), { deviceName: 'X', notificationMethods: [], extra: 1 });
});

test('numeric sensors with detection words in the name still take a number', () => {
  assert.equal(isDetectionSensor('Water Temperature'), false);
  assert.equal(isDetectionSensor('Garage Door'), true);
  const create = buildStored({ ...emptyDraft(), triggerDevice: 'Hall Motion', threshold: null }, null, true);
  assert.equal(create.condition, 'Value > 0');
});
