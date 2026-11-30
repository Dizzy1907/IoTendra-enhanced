import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeActions, parseConfig, cronToTime, timeToCron, scheduleText, defaultAction, defaultRoomNames, devicesForTemplate, stateLabel, editedCron } from './scene-logic.ts';

const set = (deviceName: string, targetState: 'ON' | 'OFF') =>
    ({ room: 'r', deviceId: deviceName, deviceName, actionType: 'SET_STATE' as const, targetState });

test('describeActions groups by kind and state', () => {
    const a = [
        ...Array.from({ length: 6 }, (_, i) => set(`Light ${i}`, 'OFF')),
        set('Kitchen Window 1', 'OFF'),
        set('Kitchen Curtain 1', 'ON'),
    ];
    assert.equal(describeActions(a), 'Turns off 6 lights, closes 1 window and opens 1 curtain.');
});

test('describeActions merges repeated verbs and handles empty', () => {
    assert.equal(describeActions([set('Door 1', 'OFF'), set('Window 1', 'OFF'), set('Window 2', 'OFF')]), 'Closes 1 door and 2 windows.');
    assert.equal(describeActions([]), '');
});

test('describeActions covers temperature and alerts', () => {
    const t = { room: 'r', deviceId: 't', deviceName: 'Temp', actionType: 'SET_TEMPERATURE' as const, targetTemperature: 21, tempUnit: 'C' as const };
    const n = { room: 'r', deviceId: 'n', deviceName: 'Motion', actionType: 'NOTIFY' as const };
    assert.equal(describeActions([t, n, n]), 'Sets the temperature to 21°C and sends an alert.');
});

test('parseConfig reads PascalCase and camelCase', () => {
    const p = parseConfig('{"RoomNames":["Hall"],"Triggers":[{"Room":"Scene","Actions":[{"DeviceId":"1","DeviceName":"Hall Light","ActionType":"SET_STATE","TargetState":"ON"}]}]}');
    assert.deepEqual(p?.roomNames, ['Hall']);
    assert.equal(p?.triggers[0].actions[0].deviceName, 'Hall Light');
    assert.equal(parseConfig('{}'), null);
    assert.equal(parseConfig('nope'), null);
});

test('cron and time round trip', () => {
    assert.equal(cronToTime('30 8 * * *'), '08:30');
    assert.equal(timeToCron('08:30'), '30 8 * * *');
    assert.equal(timeToCron(''), '');
    assert.equal(cronToTime(''), '');
    assert.equal(scheduleText('0 8 * * *'), 'Daily at 08:00');
    assert.equal(scheduleText(''), 'Manual');
    assert.equal(cronToTime('0 8 * * 1-5'), '');
    assert.equal(scheduleText('0 8 * * 1-5'), 'Schedule 0 8 * * 1-5');
});

test('template defaults', () => {
    const d = { id: '1', name: 'Hall Light 1' };
    assert.equal(defaultAction(d, 'Hall', 1)?.targetState, 'OFF');
    assert.equal(defaultAction(d, 'Hall', 0)?.targetState, 'ON');
    assert.equal(defaultAction({ id: '2', name: 'Motion' }, 'Hall', 0), null);
    assert.deepEqual(defaultRoomNames(1, ['Kids Room', 'Hall']), ['Kids Room']);
    assert.equal(devicesForTemplate([d, { id: '3', name: 'Curtain 1' }], 0, 'Hall').length, 1);
    assert.equal(stateLabel('Window 1', 'OFF'), 'Close');
    assert.equal(stateLabel('Light 1', 'ON'), 'Turn on');
});

test('editing keeps a non-daily cron unless the time changes', () => {
    assert.equal(editedCron('0 8 * * 1-5', cronToTime('0 8 * * 1-5')), '0 8 * * 1-5');
    assert.equal(editedCron('*/30 * * * *', cronToTime('*/30 * * * *')), '*/30 * * * *');
    assert.equal(editedCron('0 8 * * 1-5', '09:15'), '15 9 * * *');
    assert.equal(editedCron('*/30 * * * *', '07:00'), '0 7 * * *');
    assert.equal(editedCron('30 8 * * *', ''), '');
    assert.equal(editedCron(null, ''), '');
});
