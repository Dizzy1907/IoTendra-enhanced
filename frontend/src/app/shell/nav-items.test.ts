import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navItemsFor, roleSegment } from './nav-items.ts';

const paths = (role: string) => navItemsFor(role).map(i => i.path);

test('Admin sees every page', () => {
  assert.deepEqual(paths('Admin'), ['home', 'scenes', 'rules', 'activity', 'settings']);
});

test('Adult and Child see Home and Scenes only', () => {
  assert.deepEqual(paths('Adult'), ['home', 'scenes']);
  assert.deepEqual(paths('Child'), ['home', 'scenes']);
});

test('unknown or removed roles get the smallest set', () => {
  assert.deepEqual(paths('HomeOwner'), ['home', 'scenes']);
  assert.deepEqual(paths(''), ['home', 'scenes']);
});

test('every item has a sentence-case label and an icon', () => {
  for (const item of navItemsFor('Admin')) {
    assert.match(item.label, /^[A-Z][a-z ]*$/);
    assert.ok(item.icon.length > 0);
  }
});

test('roleSegment cases the role the way the URL expects', () => {
  assert.equal(roleSegment('Admin'), 'Admin');
  assert.equal(roleSegment('child'), 'Child');
  assert.equal(roleSegment('ADULT'), 'Adult');
  assert.equal(roleSegment(''), '');
});
