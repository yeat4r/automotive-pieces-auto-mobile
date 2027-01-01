/* global test, expect, beforeEach */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { complaints, measured, open, settle, tap, who, words } from './phone';
import { useBasketBar } from '../../src/store/basket-bar';
import { useCart } from '../../src/store/cart';
import { useCheckout } from '../../src/store/checkout';
import { usePeek } from '../../src/store/peek';

/**
 * What moves (ARCHITECTURE §48), by what it leaves behind: nothing is drawn
 * here, so what is checked is that an iPhone gets to the end of each.
 */
const nothingWrong = () => {
  expect(words()).not.toContain('Un problème est survenu');
  expect(complaints).toEqual([]);
};
const inBasket = async () => JSON.parse(await AsyncStorage.getItem('apa-cart')).state.items.map((item) => item.qty);
// For the eye and the thumb only: a screen reader has the field over it.
const ruler = () => screen.queryByTestId('ruler', { includeHiddenElements: true });
const write = (id, text) => act(async () => void fireEvent.changeText(screen.getByTestId(id), text));

// The app is the same one from test to test: its basket is emptied, as its storage is, and what stood over the page is gone.
beforeEach(() => {
  useCart.getState().clear();
  useBasketBar.getState().hide();
  usePeek.getState().let();
});

test('the "+" on a part counts, and the bar says what the shop makes it', async () => {
  await open('/famille/filtres');
  await tap(/^Ajouter .* au panier$/, { which: 0 });
  expect(await inBasket()).toEqual([1]);
  expect(screen.getByTestId('basket-bar')).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /^Voir le panier, 1 article, .*\d,\d{3}.DT/ }).length).toBe(1);
  nothingWrong();
});

test('a part held comes up with what can be done with it, and goes in from there', async () => {
  await open('/famille/freinage');
  await act(async () => void fireEvent(screen.getAllByRole('button', { name: /, (En stock|Sur commande)$/ }).at(0), 'longPress'));
  await settle();
  expect(screen.getByTestId('peek')).toBeTruthy();
  expect(words()).toContain('Demander à la boutique');
  expect(words()).toContain('Partager');
  await tap(/^Ajouter au panier$/);
  await settle();
  expect(await inBasket()).toEqual([1]);
  expect(screen.queryByTestId('peek')).toBeNull();
  nothingWrong();
});

test('the search box that is pressed opens the page it is typed in', async () => {
  await open('/');
  await act(async () => void fireEvent.press(screen.getAllByRole('search').at(0)));
  await settle();
  expect(screen.getByTestId('search-field')).toBeTruthy();
  nothingWrong();
});

test('a code by SMS: the sixth figure is the button, and a wrong one leaves the boxes', async () => {
  await open('/compte/connexion', { signedIn: false });
  await write('phone-number', '20111333');
  expect(screen.getByTestId('phone-number').props.value).toBe('20 111 333');
  await act(async () => void fireEvent.press(screen.getByTestId('phone-send')));
  await settle();
  expect(words()).toContain('Code envoyé au');
  await write('phone-code', '000000');
  await settle();
  expect(words()).toContain('Ce n’est pas le bon code');
  expect(screen.getByTestId('phone-code').props.value).toBe('');
  nothingWrong();
});

test('an order leaves once, and its ticket is under the tick', async () => {
  useCart.getState().add({ ...who.part, brand: '', familySlug: 'moteur', imageUrl: null }, 1);
  useCheckout.getState().update({ customerName: 'Nour Essai', phone: '20 111 222', governorate: 'Tunis', address: '5 rue du Soir', deliveryMethod: 'DELIVERY', savedAddressId: undefined, delegation: 'El Menzah', notes: '' });
  await open('/commande/livraison');
  const go = screen.getAllByRole('button', { name: /^Commander · / }).at(-1);
  await act(async () => void fireEvent.press(go));
  await act(async () => void fireEvent.press(go));
  await settle(2600);
  expect(words()).toContain('Merci Nour');
  expect(screen.queryByTestId('order-moment')).toBeNull();
  expect(await inBasket()).toEqual([]);
  nothingWrong();
});

test('the mileage is typed the first time, and pulled from there after', async () => {
  await open('/garage');
  await act(async () => void fireEvent.press(screen.getAllByTestId('garage-mileage').at(0)));
  await settle();
  await measured('sheet', 420);
  expect(ruler()).toBeNull();
  await write('mileage-field', '142357');
  await tap(/^Enregistrer$/);
  const kept = async () => Object.values(JSON.parse(await AsyncStorage.getItem('apa-vehicle-care')).state.byEngine)[0].mileageKm;
  expect(await kept()).toBe(142357);
  await settle();
  await act(async () => void fireEvent.press(screen.getAllByTestId('garage-mileage').at(0)));
  await settle();
  await measured('sheet', 480);
  expect(ruler()).toBeTruthy();
  nothingWrong();
});

test('a reason for a return opens to say what goes with it', async () => {
  await open(`/retour/${who.delivered}`);
  const first = () => screen.getAllByRole('radio').at(0);
  const before = words().length;
  await act(async () => void fireEvent.press(first()));
  await settle();
  expect(first()).toBeChecked();
  expect(words().length).toBeGreaterThan(before);
  nothingWrong();
});

test('back from the search, the box is where it was', async () => {
  await open('/');
  await act(async () => void fireEvent.press(screen.getAllByRole('search').at(0)));
  await settle();
  await act(async () => router.back());
  await settle();
  expect(screen.queryByTestId('search-field')).toBeNull();
  nothingWrong();
});

test('three taps put a car in the garage', async () => {
  await open('/garage/ajouter', { car: false });
  await tap(/^BMW/, { which: 0 });
  expect(words()).toContain('Choisissez le modèle');
  await tap(/^Série 1/);
  expect(words()).toContain('Choisissez la motorisation');
  await tap(/^116i/);
  await settle(900);
  const garage = JSON.parse(await AsyncStorage.getItem('apa-vehicle')).state;
  expect(garage.active.engineId).toBe(who.car.engineId);
  expect(garage.vehicles).toHaveLength(1);
  expect(words()).toContain('BMW Série 1 (E87) enregistrée');
  nothingWrong();
});
