/* global test, expect */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { complaints, measured, open, settle, tap, who, words } from './phone';

const nothingWrong = () => {
  expect(words()).not.toContain('Un problème est survenu');
  expect(complaints).toEqual([]);
};

test('a card opens its part, the part goes in the basket, the basket leads to the order', async () => {
  await open('/pieces-compatibles');
  // The card itself: the "+" on it carries the part's name too, and comes after.
  await tap(new RegExp(who.part.name.slice(0, 24)), { which: 0 });
  expect(words()).toContain(`Réf. ${who.part.sku}`);

  await tap(/Ajouter au panier/);
  const basket = JSON.parse(await AsyncStorage.getItem('apa-cart'));
  expect(basket.state.items.map((item) => [item.sku, item.qty])).toEqual([[who.part.sku, 1]]);

  await act(async () => router.navigate('/panier'));
  await settle();
  await tap(/^Commander/);
  expect(words()).toContain('Mode de livraison');
  expect(words()).toContain('Récapitulatif');
  nothingWrong();
});

test('a list is sorted from its sheet', async () => {
  await open('/famille/filtres');
  await tap(/^Trier/);
  await measured('sheet', 420);
  await tap(/Prix croissant/, { role: 'radio' });
  // The sheet is gone, and the button it came from says what was chosen.
  expect(screen.queryAllByRole('radio', { name: /Prix croissant/ })).toHaveLength(0);
  expect(screen.getAllByRole('button', { name: /Prix croissant/ }).length).toBeGreaterThan(0);
  nothingWrong();
});
