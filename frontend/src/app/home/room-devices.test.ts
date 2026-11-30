import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    deviceKind,
    windowPairs,
    shortName,
    roomSummary,
    houseSentence,
} from './room-devices.ts';

type D = Parameters<typeof deviceKind>[0];
const dev = (name: string, extra: Partial<D> = {}): D => ({
    id: name,
    name,
    serialNumber: 's',
    type: 'Actuator',
    isActive: false,
    ...extra,
});

test('deviceKind classifies by name', () => {
    assert.equal(deviceKind(dev('Kitchen Ceiling Light 1')), 'light');
    assert.equal(deviceKind(dev('Hall Chandelier')), 'light');
    assert.equal(deviceKind(dev('Kids Room Window 1 - Left')), 'window');
    assert.equal(deviceKind(dev('Kitchen Curtain 3')), 'curtain');
    assert.equal(deviceKind(dev('Garage Main Entry')), 'door');
    assert.equal(deviceKind(dev('Hall Front Door')), 'door');
    assert.equal(deviceKind(dev('IoTendra_ESP32')), 'other');
});

test('deviceKind classifies sensors before light rules', () => {
    assert.equal(deviceKind(dev('Living Room Temperature Sensor', { type: 'Sensor' })), 'temperature');
    assert.equal(deviceKind(dev('Humidity Sensor', { type: 'Sensor' })), 'humidity');
    assert.equal(deviceKind(dev('Garage Motion Sensor', { type: 'Sensor' })), 'motion');
    assert.equal(deviceKind(dev('Light Sensor', { type: 'Sensor', sensorType: 'Light', isActive: true })), 'other');
    assert.equal(deviceKind(dev('X', { type: 'Sensor', sensorType: 'Smoke' })), 'smoke');
    assert.equal(deviceKind(dev('Basement Water Sensor', { type: 'Sensor' })), 'leak');
});

test('windowPairs pairs left and right', () => {
    const pairs = windowPairs([
        dev('Kitchen Window 1 - Left'),
        dev('Kitchen Window 1 - Right'),
        dev('Kitchen Window 3 - Right'),
    ]);
    assert.equal(pairs.length, 2);
    assert.equal(pairs[0].label, 'Window 1');
    assert.ok(pairs[0].left && pairs[0].right);
    assert.equal(pairs[1].label, 'Window 3');
    assert.equal(pairs[1].left, undefined);
    assert.ok(pairs[1].right);
});

test('shortName drops the room name', () => {
    assert.equal(shortName(dev('Kitchen Ceiling Light 1'), 'Kitchen'), 'Ceiling Light 1');
    assert.equal(shortName(dev('Hall Chandelier'), 'Kitchen'), 'Hall Chandelier');
});

test('roomSummary', () => {
    assert.equal(roomSummary([dev('Kitchen Ceiling Light 1', { isActive: true }), dev('Kitchen Night Light', { isActive: true })]), '2 lights');
    assert.equal(roomSummary([dev('Kitchen Night Light', { isActive: true })]), '1 light');
    assert.equal(roomSummary([dev('Kitchen Window 1 - Left', { isActive: true })]), 'Window open');
    assert.equal(roomSummary([dev('Hall Front Door')]), 'Locked');
    assert.equal(roomSummary([dev('Hall Front Door', { isActive: true })]), 'Unlocked');
    assert.equal(roomSummary([dev('Kitchen Night Light')]), '');
    assert.equal(roomSummary([dev('IoTendra_ESP32', { isActive: true })]), '');
    assert.equal(
        roomSummary([
            dev('A Light', { isActive: true }),
            dev('A Window', { isActive: true }),
            dev('A Door', { isActive: true }),
        ]),
        '1 light, Unlocked',
    );
});

test('houseSentence', () => {
    assert.equal(
        houseSentence([{ name: 'Kitchen', devices: [dev('Kitchen Night Light'), dev('Kitchen Door')] }]),
        'Everything is off and closed',
    );
    assert.equal(
        houseSentence([
            {
                name: 'Kitchen',
                devices: [
                    dev('Kitchen Ceiling Light 1', { isActive: true }),
                    dev('Kitchen Night Light', { isActive: true }),
                    dev('Kitchen Window 1 - Left', { isActive: true }),
                    dev('Kitchen Door'),
                ],
            },
            { name: 'Hall', devices: [dev('Hall Chandelier', { isActive: true }), dev('Hall Front Door')] },
        ]),
        '3 lights on, Kitchen window open, all doors locked',
    );
    assert.equal(
        houseSentence([{ name: 'Hall', devices: [dev('Hall Front Door', { isActive: true })] }]),
        '1 door unlocked',
    );
});

test('houseSentence tolerates missing room and unknown devices', () => {
    assert.doesNotThrow(() =>
        houseSentence([
            { name: '', devices: [dev('IoTendra_ESP32', { room: null as unknown as undefined })] },
            { name: 'Kitchen', devices: [] },
        ]),
    );
    // Grouping comes from the rooms argument, not from device.room.
    const lit = dev('Kitchen Night Light', { isActive: true, room: null as unknown as undefined });
    assert.equal(houseSentence([{ name: 'Kitchen', devices: [lit] }]), '1 light on');
    assert.equal(houseSentence([]), 'Everything is off and closed');
    const d = dev('Light Sensor', { type: 'Sensor', sensorType: 'Light', isActive: true, room: null as unknown as undefined });
    assert.equal(houseSentence([{ name: 'X', devices: [d] }]), 'Everything is off and closed');
});
