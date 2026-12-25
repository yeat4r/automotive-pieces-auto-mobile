import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shortCarName } from '../car-name';

const car = (modelName: string, engineId = modelName, makeName = 'BMW') => ({ engineId, makeName, modelName });

test('a car in a sentence goes by its make and model, without the catalogue’s generation, and its number is held to it', () => {
  assert.equal(shortCarName(car('Série 1 (E87)')), 'BMW Série\u00a01');
  assert.equal(shortCarName(car('Clio IV', 'x', 'Renault')), 'Renault Clio\u00a0IV');
  assert.equal(shortCarName(car('Logan', 'y', 'Dacia')), 'Dacia Logan');
  assert.equal(shortCarName(null), '');
});

test('it keeps the generation when two cars would share the name', () => {
  const old = car('Série 1 (E87)');
  const recent = car('Série 1 (F20)');
  assert.equal(shortCarName(old, [old, recent]), 'BMW Série 1 (E87)');
  assert.equal(shortCarName(recent, [old, recent]), 'BMW Série 1 (F20)');
});

test('two engines of one car are one name', () => {
  const petrol = car('Série 1 (E87)', '116i');
  const diesel = car('Série 1 (E87)', '118d');
  assert.equal(shortCarName(petrol, [petrol, diesel]), 'BMW Série\u00a01');
});

test('a model that is nothing but its brackets keeps them', () => {
  assert.equal(shortCarName(car('(E30)')), 'BMW (E30)');
});
