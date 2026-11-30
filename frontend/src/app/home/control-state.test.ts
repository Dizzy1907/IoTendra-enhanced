import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPending, revert } from './control-state.ts';

type D = Parameters<typeof applyPending>[0][number];
const dev = (id: string, isActive: boolean): D => ({ id, name: id, serialNumber: 's', type: 'Actuator', isActive });

test('applyPending flips only the pending device', () => {
    const devices = [dev('id1', false), dev('id2', false)];
    const out = applyPending(devices, new Map([['id1', true]]));
    assert.equal(out[0].isActive, true);
    assert.equal(out[1].isActive, false);
    assert.equal(out[1], devices[1], 'untouched devices keep their identity');
    assert.equal(devices[0].isActive, false, 'input is not mutated');
});

test('applyPending with no pending returns the same list', () => {
    const devices = [dev('id1', true)];
    assert.equal(applyPending(devices, new Map()), devices);
});

test('revert removes the entry so the server value shows again', () => {
    const pending = new Map([['id1', true], ['id2', false]]);
    const next = revert(pending, 'id1');
    assert.equal(next.has('id1'), false);
    assert.equal(next.get('id2'), false);
    assert.equal(pending.has('id1'), true, 'input map is not mutated');
    const devices = [dev('id1', false)];
    assert.equal(applyPending(devices, next)[0].isActive, false);
});
