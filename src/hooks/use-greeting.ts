import { useEffect, useState } from 'react';

import { feel } from '@/lib/haptics';
import { justArrived } from '@/lib/live-order';
import { useLiveOrders } from '@/store/live-orders';
import { whenHydrated } from '@/store/storage';

/** When the tick has landed on the parcel (ui/order-scene). */
const LANDS = 580;

/**
 * True from the moment an order's arrival is greeted: the first time its page
 * is seen on this phone with the shop saying it has been delivered, once, and
 * only while that is news (lib/live-order). `deliveredAt`: when the shop said
 * so, nothing before.
 */
export function useGreeting(ref: string, deliveredAt: string | null): boolean {
  const [glad, setGlad] = useState(false);
  useEffect(() => {
    if (!justArrived(deliveredAt)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = false;
    void whenHydrated(useLiveOrders).then(() => {
      if (left || useLiveOrders.getState().greeted.includes(ref)) return;
      timer = setTimeout(() => {
        useLiveOrders.getState().greet(ref);
        feel.done();
        setGlad(true);
      }, LANDS);
    });
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [ref, deliveredAt]);
  return glad;
}
