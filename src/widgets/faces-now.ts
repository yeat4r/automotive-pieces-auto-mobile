import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

import { LOCALE_KEY } from '@/i18n/provider';
import { pickLocale, type Locale } from '@/i18n/locales';
import { translator } from '@/i18n/translate';
import { carFace, deliveredUntil, orderFace, overDays, quickFace } from '@/lib/widget-faces';
import { useGarage } from '@/store/garage';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';
import { whenHydrated } from '@/store/storage';
import { useVehicleCare } from '@/store/vehicle-care';

import type { Faces } from './platform';

/** How far ahead a phone can go on counting without the app being opened. */
const DAYS_AHEAD = 30;

/** The language chosen in the app, read from where it is kept: a widget may be redrawn with no app around it. */
async function chosenLocale(): Promise<Locale> {
  const saved = await AsyncStorage.getItem(LOCALE_KEY).catch(() => null);
  if (saved === 'fr' || saved === 'ar' || saved === 'en') return saved;
  return pickLocale(Localization.getLocales().map((l) => l.languageTag));
}

/** Every widget's words, from what this phone knows. */
export async function facesNow(locale?: Locale): Promise<Faces> {
  await Promise.all([useOrders, useLiveOrders, useGarage, useVehicleCare].map((s) => whenHydrated(s)));
  const lang = locale ?? (await chosenLocale());
  const t = translator(lang);
  const now = new Date();
  const { orders } = useOrders.getState();
  const { byRef } = useLiveOrders.getState();
  const vehicle = useGarage.getState().active;
  const care = vehicle ? useVehicleCare.getState().byEngine[vehicle.engineId] : undefined;
  const order = (at: Date) => orderFace({ orders, live: byRef, t, locale: lang, now: at });
  const car = (at: Date) => carFace({ vehicle, care, t, locale: lang, now: at });
  const quick = quickFace(t, lang, vehicle !== null);
  const turns = deliveredUntil(byRef);
  return {
    order: overDays(order, now, DAYS_AHEAD, turns),
    car: overDays(car, now, DAYS_AHEAD),
    quick,
    board: overDays((at) => ({ order: order(at), car: car(at), quick }), now, DAYS_AHEAD, turns),
  };
}
