import { useCallback } from 'react';

import { ordersApi, type Order } from '@/api/orders';
import { useLive } from '@/hooks/use-live';
import { canStartReturn } from '@/lib/returns';
import { noteOrder } from '@/services/live-orders';
import { useAccount } from '@/store/account';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';

/** How far back is looked: past that, "Mes commandes" is the place. */
const RECENT = 8;

/**
 * The account's delivered orders that something can still be done about, as
 * the shop says for each: orders are the account's, and a phone that is
 * signed out shows none (the owner, September 2026). `expected` is how many
 * the phone already knows were delivered, for a page that keeps their place
 * while it asks.
 */
export function useReturnable(): { orders: Order[]; loading: boolean; expected: number } {
  const signedIn = useAccount((s) => s.status) === 'signedIn';
  const refs = useOrders((s) => (signedIn ? s.orders.slice(0, RECENT).map((o) => o.ref).join(',') : ''));
  const tokenFor = useOrders((s) => s.tokenFor);
  const known = useLiveOrders((s) => s.byRef);
  const load = useCallback(
    async (signal: AbortSignal) => {
      const read = await Promise.all(
        refs
          .split(',')
          .filter(Boolean)
          .map(async (ref) => {
            const token = await tokenFor(ref);
            if (!token) return null;
            // One that cannot be read is left out: "Mes commandes" still has it.
            const order = await ordersApi.get(ref, token, signal).catch(() => null);
            if (order) void noteOrder(order);
            return order;
          }),
      );
      return read.filter((o): o is Order => o !== null && canStartReturn(o));
    },
    [refs, tokenFor],
  );
  const live = useLive(load);
  return {
    orders: live.status === 'loaded' ? live.data : [],
    loading: live.status === 'loading' && refs !== '',
    expected: refs.split(',').filter((ref) => known[ref]?.status === 'DELIVERED').length,
  };
}
