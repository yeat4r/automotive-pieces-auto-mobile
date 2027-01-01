import { test } from 'node:test';
import assert from 'node:assert/strict';

import { formatDT, ltr, reading, shortDate } from '../format';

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

test('on an Arabic page, a name in Latin letters is read its own way, whatever it opens on', () => {
  for (const name of ['1.4 TSI', 'Golf VII', 'Série 3 (E90)', '5W30', '4 bougies NGK', ltr('1.5 dCi'), formatDT(89)]) assert.equal(reading(name), 'ltr', name);
});

test('and Arabic, or a figure with nothing to say which way, is read the page’s way', () => {
  for (const text of ['بنزين', `بنزين · ${ltr('125 ch')}`, 'زيت 5W30', '12:30', '']) assert.equal(reading(text), 'rtl', text);
});
