import { ordersApi, type Order, type OrderStatus } from '@/api/orders';
import { shopApi } from '@/api/shop';
import { FINAL } from '@/lib/active-order';
import { deliveryDelay } from '@/lib/checkout';
import { savedAccountToken } from '@/store/account';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders } from '@/store/orders';
import { whenHydrated } from '@/store/storage';

const RECENT_MS = 90 * 24 * 60 * 60_000;

/** Remember what the shop just said about an order, wherever it was read. */
export async function noteOrder(order: Order): Promise<void> {
  // The shop's delay is only needed for a parcel on its way with no day promised; its settings are cached for the session.
  const counting = order.deliveryMethod === 'DELIVERY' && order.status === 'SHIPPED' && !order.estimate;
  const settings = counting ? await shopApi.settings().catch(() => null) : null;
  useLiveOrders.getState().see(order, settings ? deliveryDelay(settings, order.governorate) : null);
}

export type Moved = { order: Order; before: OrderStatus | null };

/**
 * Ask the shop where the orders still moving are, and remember the answers
 * (store/live-orders). Used by the watch while the app is open and by the
 * widgets while it is not, so both read the shop the same way.
 *
 * Signed out there are none: orders are the account's. Offline, or on a
 * locked phone that will not hand over the key, nothing changes and the last
 * known state stands, with the hour it was read.
 */
export async function refreshLiveOrders({ limit = 10 }: { limit?: number } = {}): Promise<Moved[]> {
  await Promise.all([whenHydrated(useOrders), whenHydrated(useLiveOrders)]);
  const account = await savedAccountToken();
  if (!account) return [];
  const { byRef } = useLiveOrders.getState();
  const moving = useOrders
    .getState()
    .orders.filter((o) => Date.now() - Date.parse(o.placedAt) < RECENT_MS && !FINAL.includes(byRef[o.ref]?.status))
    .slice(0, limit);
  const read = await Promise.all(
    moving.map(async ({ ref }): Promise<Moved | null> => {
      const key = (await useOrders.getState().ownToken(ref)) ?? account;
      const order = await ordersApi.get(ref, key).catch(() => null);
      return order ? { order, before: byRef[ref]?.status ?? null } : null;
    }),
  );
  const answered = read.filter((m): m is Moved => m !== null);
  for (const { order } of answered) await noteOrder(order);
  return answered;
}
