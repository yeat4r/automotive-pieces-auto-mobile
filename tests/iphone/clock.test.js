/* global test, expect */
import { act } from '@testing-library/react-native';
import { router } from 'expo-router';

import { complaints, open, pieces, settle } from './phone';

/**
 * The clock and the battery, over every page. An iPhone asks the screen in
 * front what colour they are (components/clock), and follows its own dark
 * mode when nobody answers: on an app kept light, white on white.
 */
const clock = () => [...new Set(pieces(/^RNSScreen$/).map((s) => s.props.statusBarStyle).filter(Boolean))];

test('the clock is light on the road and dark on a pale page', async () => {
  await open('/');
  expect(clock()).toEqual(['light']);
  await act(async () => router.navigate('/catalogue'));
  await settle();
  expect(clock()).toEqual(['dark']);
  await act(async () => router.push('/marque/bosch'));
  await settle();
  expect(clock()).toEqual(['dark']);
  await act(async () => router.push('/demande'));
  await settle();
  expect(clock()).toEqual(['dark']);
  await act(async () => router.push('/compte/apparence'));
  await settle();
  expect(clock()).toEqual(['light']);
  expect(complaints).toEqual([]);
});
