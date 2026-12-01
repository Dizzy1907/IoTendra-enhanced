import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeActions, parseConfig, cronToTime, timeToCron, scheduleText, defaultAction, defaultRoomNames, devicesForTemplate, stateLabel, editedCron, rebaseScene, withRoomNames, editRoles, savedRoles } from './scene-logic.ts';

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
    assert.equal(stateLabel({ name: 'Window 1' }, 'OFF'), 'Close');
    assert.equal(stateLabel({ name: 'Light 1' }, 'ON'), 'Turn on');
});

test('editing keeps a non-daily cron unless the time changes', () => {
    assert.equal(editedCron('0 8 * * 1-5', cronToTime('0 8 * * 1-5')), '0 8 * * 1-5');
    assert.equal(editedCron('*/30 * * * *', cronToTime('*/30 * * * *')), '*/30 * * * *');
    assert.equal(editedCron('0 8 * * 1-5', '09:15'), '15 9 * * *');
    assert.equal(editedCron('*/30 * * * *', '07:00'), '0 7 * * *');
    assert.equal(editedCron('30 8 * * *', ''), '');
    assert.equal(editedCron(null, ''), '');
});

test('devices take the name of their assigned room, not the old room text', () => {
    const rooms = [{ id: 'a', name: 'Study' }];
    const out = withRoomNames([{ subAccountId: 'a', room: 'Old' }, { subAccountId: undefined, room: 'Old' }], rooms);
    assert.deepEqual(out.map(d => d.room), ['Study', undefined]);
});

test('a saved scene follows moved devices and renamed rooms, and keeps unassigned ones', () => {
    const act = (deviceId: string, room: string) => ({ deviceId, deviceName: deviceId, room, actionType: 'SET_STATE' as const, targetState: 'ON' as const });
    const out = rebaseScene(['Office', 'Hall'], [act('1', 'Office'), act('2', 'Hall')], [{ id: '1', name: '1', room: 'Study' }, { id: '2', name: '2' }]);
    assert.deepEqual(out.actions.map(a => a.room), ['Study', 'Hall']);
    assert.deepEqual(out.rooms, ['Hall', 'Study']);
});

test('a scene with no role limit ticks every role, and saving always keeps Admin', () => {
    assert.deepEqual(editRoles([], ['a', 'c']), ['a', 'c']);
    assert.deepEqual(editRoles(['c'], ['a', 'c']), ['c']);
    assert.deepEqual(savedRoles(['c'], 'a'), ['c', 'a']);
    assert.deepEqual(savedRoles([], 'a'), ['a']);
    assert.deepEqual(savedRoles(['a'], 'a'), ['a']);
});

test('scenes use the chosen kind, and never offer a sensor', () => {
    const lamp = { id: '1', name: 'Lamp', type: 'Actuator', sensorType: 'Light' };
    const gate = { id: '2', name: 'Gate', type: 'Actuator', sensorType: 'Door' };
    assert.equal(defaultAction(lamp, 'Hall', 1)?.targetState, 'OFF');
    assert.equal(defaultAction(gate, 'Hall', 0)?.targetState, 'OFF');
    assert.equal(defaultAction({ id: '3', name: 'Light Sensor', type: 'Sensor' }, 'Hall', 0), null);
    assert.equal(devicesForTemplate([lamp, gate], 1, 'Hall').length, 1);
    assert.equal(stateLabel(lamp, 'ON'), 'Turn on');
    const act = { deviceId: '1', deviceName: 'Lamp', room: 'Hall', actionType: 'SET_STATE' as const, targetState: 'ON' as const };
    assert.equal(describeActions([act], [lamp]), 'Turns on 1 light.');
});
