/* global test, expect */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { complaints, measured, open, settle, tap, who, words } from './phone';
import { useCart } from '../../src/store/cart';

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

test('a job puts what is ticked in the basket, and a line taken out comes back', async () => {
  // The app is the same one from test to test: its basket is emptied, as its storage is.
  useCart.getState().clear();
  await open('/travaux/vidange');
  const ticked = screen.getAllByRole('checkbox', { checked: true }).length;
  expect(ticked).toBeGreaterThan(0);
  await tap(/^Ajouter au panier$/);
  const inBasket = async () => JSON.parse(await AsyncStorage.getItem('apa-cart')).state.items.map((item) => item.sku);
  const put = await inBasket();
  expect(put).toHaveLength(ticked);

  await act(async () => router.navigate('/panier'));
  await settle();
  // The bin at the end of a quantity of one: what a push of the finger does too.
  await tap(/^Retirer$/, { which: 0 });
  await settle();
  expect(await inBasket()).toEqual(put.slice(1));
  await tap(/^Annuler$/);
  expect(await inBasket()).toEqual(put);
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

test('an opening writes the message to the shop, about the order it was opened from', async () => {
  await open(`/demande?order=${who.coming}`);
  expect(words()).toContain(`Commande ${who.coming}`);
  // An order's questions stay with the order.
  expect(screen.queryByTestId('ask-whatsapp')).toBeNull();
  await tap(/Où est ma commande/);
  expect(screen.getByTestId('ask-body').props.value).toMatch(/où en est ma commande/);
  expect(screen.queryByTestId('ask-tries')).toBeNull();
  nothingWrong();
});

test('a family on a maker’s page keeps only its parts, and lets go', async () => {
  await open('/marque/bosch');
  const parts = () => screen.getAllByRole('button', { name: /, (En stock|Sur commande|Indisponible)$/ }).length;
  const all = parts();
  expect(all).toBeGreaterThan(1);
  await tap(/^Moteur/, { role: 'switch' });
  expect(parts()).toBeLessThan(all);
  await tap(/^Moteur/, { role: 'switch' });
  expect(parts()).toBe(all);
  nothingWrong();
});
