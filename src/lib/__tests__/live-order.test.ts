import { test } from 'node:test';
import assert from 'node:assert/strict';

import { justArrived } from '../live-order';

const NOW = Date.parse('2027-01-01T12:00:00Z');

test('a parcel delivered this week is news', () => {
  assert.equal(justArrived('2027-01-01T11:59:00Z', NOW), true);
  assert.equal(justArrived('2026-12-26T12:00:00Z', NOW), true);
});

test('one delivered long ago, or not delivered, is not', () => {
  assert.equal(justArrived('2026-12-24T12:00:00Z', NOW), false);
  assert.equal(justArrived('2026-03-02T08:00:00Z', NOW), false);
  assert.equal(justArrived(null, NOW), false);
  assert.equal(justArrived('not a date', NOW), false);
});

test('the phone that is a little behind the shop still greets it', () => {
  assert.equal(justArrived('2027-01-01T12:03:00Z', NOW), true);
});
