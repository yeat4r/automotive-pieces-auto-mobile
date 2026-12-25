/* global test, expect */
import { complaints, open, tap, words } from './phone';

test('the first time the app is opened: the welcome, then the shop', async () => {
  await open('/', { welcomed: false, signedIn: false, car: false });
  await tap('Commencer');
  await tap('Continuer sans compte');
  expect(words()).toContain('Choisir mon véhicule');
  await tap('Plus tard');
  expect(words()).toContain('Parcourir par famille');
  expect(complaints).toEqual([]);
});
