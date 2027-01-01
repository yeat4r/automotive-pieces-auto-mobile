/* global expect */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/testing-library';

import who from './who.json';

const { keychain, complaints } = global.__phone;
process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
const app = getMockContext('./src/app');

/** Let the shop answer and the screen settle. The clock is the real one; a recorded shop answers at once. */
export const settle = (ms = process.env.RECORD === '1' ? 900 : 450) => act(async () => void (await new Promise((done) => setTimeout(done, ms))));

/** The launch screen's whole time on a slow day, and a little over. */
const LAUNCH = 6000;

/** The app opened at a page, on a phone that knows this much, once the launch screen has gone. */
export async function open(page, { welcomed = true, signedIn = true, car = true, locale = null } = {}) {
  complaints.length = 0;
  keychain.clear();
  await AsyncStorage.clear();
  if (welcomed) await AsyncStorage.setItem('apa-onboarding', JSON.stringify({ state: { done: true }, version: 0 }));
  if (locale) await AsyncStorage.setItem('apa-locale', locale);
  if (car) await AsyncStorage.setItem('apa-vehicle', JSON.stringify({ state: { vehicles: [who.car], active: who.car }, version: 0 }));
  if (signedIn) keychain.set('apa-account.session', 'customer').set('apa-staff.session', 'staff');
  await render(<ExpoRoot context={app} location={page} />);
  for (const since = Date.now(); screen.queryByTestId('preloader') && Date.now() - since < LAUNCH; ) await settle(100);
  expect(screen.queryByTestId('preloader')).toBeNull();
  await settle();
}

/** Every word on the phone, the pages underneath included, in the order they stand. */
export function words() {
  const found = [];
  const walk = (node) => (typeof node === 'string' ? found.push(node) : Array.isArray(node) ? node.forEach(walk) : node && walk(node.children));
  walk(screen.toJSON());
  // No-break spaces and the marks that keep a price left to right are not words.
  return found.join('|').replace(/\u00a0/g, ' ').replace(/[\u2066-\u2069]/g, '');
}

/** The pieces the phone draws itself (a header, the tab bar), by the name react-native-screens gives them. */
export function pieces(named) {
  const found = [];
  const walk = (node) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      if (named.test(node.type)) found.push(node);
      walk(node.children);
    }
  };
  walk(screen.toJSON());
  return found;
}

/** Tap what has that name: the topmost of them, or the one asked for. */
export async function tap(name, { role = 'button', which = -1 } = {}) {
  await act(async () => void fireEvent.press(screen.getAllByRole(role, { name }).at(which)));
  await settle();
}

/** A phone measures what it draws, and a sheet waits to know its height before it moves. Nothing is drawn here: say it. */
export async function measured(id, height) {
  await act(async () => void fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 393, height } } }));
  await settle();
}

export { complaints, who };
