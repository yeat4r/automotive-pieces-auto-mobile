import { useEffect } from 'react';

import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';
import { whenHydrated } from '@/store/storage';
import { useVehicleCare } from '@/store/vehicle-care';
import { facesNow } from '@/widgets/faces-now';
import { host } from '@/widgets/host';

/** Several stores change in one breath (a sign-out empties three): one redraw for all of them. */
const SETTLE_MS = 400;

/**
 * Keeps the home screen in step with the app: whatever a widget is drawn
 * from changes here first — an order moves, a car is chosen, a date is
 * saved, the language is switched, the customer signs out — and the widgets
 * follow. Signing out matters most: the order leaves the home screen with
 * the account.
 */
export function WidgetSync() {
  const { locale } = useI18n();

  // An order no longer on this phone leaves nothing behind, widgets or not.
  useEffect(() => {
    let off: (() => void) | undefined;
    let gone = false;
    void Promise.all([whenHydrated(useOrders), whenHydrated(useLiveOrders)]).then(() => {
      if (gone) return;
      const tidy = () => useLiveOrders.getState().keepOnly(useOrders.getState().orders.map((o) => o.ref));
      tidy();
      off = useOrders.subscribe(tidy);
    });
    return () => {
      gone = true;
      off?.();
    };
  }, []);

  useEffect(() => {
    if (!host.available) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const redraw = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void facesNow(locale).then(host.show), SETTLE_MS);
    };
    redraw();
    const offs = [useOrders, useLiveOrders, useGarage, useVehicleCare].map((store) => store.subscribe(redraw));
    return () => {
      if (timer) clearTimeout(timer);
      offs.forEach((off) => off());
    };
  }, [locale]);

  return null;
}
