import type { Order } from '@/api/orders';
import { useOrderList } from '@/hooks/use-order';
import { canStartReturn } from '@/lib/returns';
import { useAccount } from '@/store/account';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';

/** How far back is looked: past that, "Mes commandes" is the place. */
const RECENT = 8;

/**
 * The account's delivered orders that something can still be done about, as
 * the shop says for each: orders are the account's, and a phone that is
 * signed out shows none (the owner, September 2026). `expected` is how many
 * the phone knows were delivered and has still to read, for a page that
 * keeps their place while it asks.
 */
export function useReturnable(): { orders: Order[]; expected: number } {
  const signedIn = useAccount((s) => s.status) === 'signedIn';
  const refs = useOrders((s) => (signedIn ? s.orders.slice(0, RECENT).map((o) => o.ref).join(',') : ''));
  const live = useLiveOrders((s) => s.byRef);
  const { byRef, asking } = useOrderList(refs);
  const all = refs.split(',').filter(Boolean);
  return {
    orders: all.map((ref) => byRef[ref]).filter((o): o is Order => Boolean(o) && canStartReturn(o)),
    expected: asking ? all.filter((ref) => !byRef[ref] && live[ref]?.status === 'DELIVERED').length : 0,
  };
}
