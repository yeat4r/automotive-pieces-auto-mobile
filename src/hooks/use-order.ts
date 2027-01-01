import { useCallback, useEffect, useRef } from 'react';

import { ApiError } from '@/api/client';
import { ordersApi, type Order } from '@/api/orders';
import { useLive } from '@/hooks/use-live';
import { useResource, type Resource } from '@/hooks/use-resource';
import { noteOrder } from '@/services/live-orders';
import { useOrders } from '@/store/orders';

/**
 * One order, read with the key this phone holds for it and nothing else.
 *
 * It opens on what the shop last said of it, when this phone was told in the
 * list it was tapped in or on the page before: the card becomes its page with
 * nothing to wait for. The shop is asked again as it opens, and what is on
 * screen moves only if the order did. Without the key there is no order,
 * known or not.
 */
export function useOrder(ref: string): Resource<Order> {
  const tokenFor = useOrders((s) => s.tokenFor);
  const said = useRef<'nothing' | 'before' | 'now'>('nothing');

  const load = useCallback(
    async (signal: AbortSignal) => {
      const token = await tokenFor(ref);
      if (!token) throw new ApiError({ kind: 'unauthorized' }, 'no token on this phone');
      const known = said.current === 'now' ? undefined : ordersApi.known(ref, token);
      if (known) {
        said.current = 'before';
        return known;
      }
      const order = await ordersApi.get(ref, token, signal);
      void noteOrder(order);
      return order;
    },
    [ref, tokenFor],
  );
  const order = useResource(load);

  const again = order.status === 'loaded' ? order.reload : null;
  useEffect(() => {
    if (!again) return;
    const before = said.current === 'before';
    said.current = 'now';
    if (before) void again();
  }, [again]);

  return order;
}

/**
 * Several of them, for a list (`refs`, comma between): first what is known
 * of each, then what the shop answers. One that cannot be read keeps what was
 * known of it since the app was opened, and is not there otherwise.
 */
export function useOrderList(refs: string): { byRef: Record<string, Order>; asking: boolean } {
  const tokenFor = useOrders((s) => s.tokenFor);
  // The list the shop has been asked about: another one starts again from what is known.
  const asked = useRef<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const keys = await Promise.all(
        refs
          .split(',')
          .filter(Boolean)
          .map(async (ref) => [ref, await tokenFor(ref)] as const),
      );
      const byRef: Record<string, Order> = {};
      for (const [ref, key] of keys) {
        const known = key && ordersApi.known(ref, key);
        if (known) byRef[ref] = known;
      }
      if (asked.current !== refs && Object.keys(byRef).length) return { byRef, asking: true };
      await Promise.all(
        keys.map(async ([ref, key]) => {
          const order = key ? await ordersApi.get(ref, key, signal).catch(() => null) : null;
          if (!order) return;
          byRef[ref] = order;
          void noteOrder(order);
        }),
      );
      return { byRef, asking: false };
    },
    [refs, tokenFor],
  );
  const live = useLive(load);

  const read = live.status === 'loaded' ? live.data : null;
  const again = live.status === 'loaded' ? live.refresh : null;
  useEffect(() => {
    if (!again) return;
    asked.current = refs;
    if (read?.asking) void again();
  }, [again, read, refs]);

  return { byRef: read?.byRef ?? NONE, asking: refs !== '' && (live.status === 'loading' || read?.asking === true) };
}

const NONE: Record<string, Order> = {};
