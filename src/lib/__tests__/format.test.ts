import { test } from 'node:test';
import assert from 'node:assert/strict';

import { shortDate } from '../format';

const day = new Date(2027, 11, 5, 12).toISOString();

test('a day in few letters, with its year only where it is asked for', () => {
  assert.equal(shortDate(day, 'fr'), '5 déc.');
  assert.equal(shortDate(day, 'fr', true), '5 déc. 2027');
  assert.equal(shortDate(day, 'en'), '5 Dec');
});

test('Arabic keeps the Latin digits Tunisia writes', () => {
  assert.match(shortDate(day, 'ar', true), /5.*2027/);
});

test('what is not a date is given back as it came', () => {
  assert.equal(shortDate('bientôt', 'fr'), 'bientôt');
});
