import type { OrderStatus } from '@/api/orders';
import type { LiveOrder } from '@/lib/live-order';

/** How long "Livrée" is still news. */
export const DELIVERED_IS_NEWS_MS = 24 * 60 * 60_000;
export const FINAL: OrderStatus[] = ['DELIVERED', 'CANCELLED'];

/**
 * The one order worth showing without being asked: the most recent still on
 * its way, or, when none is, one delivered in the last day. Only orders
 * whose state the shop has told this phone; an order never read is not
 * guessed at.
 */
export function activeOrder(
  orders: { ref: string; placedAt: string }[],
  live: Record<string, LiveOrder>,
  now = new Date(),
): { ref: string; placedAt: string; live: LiveOrder } | null {
  const known = [...orders]
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt))
    .flatMap((o) => (live[o.ref] ? [{ ref: o.ref, placedAt: o.placedAt, live: live[o.ref] }] : []));
  return (
    known.find((o) => !FINAL.includes(o.live.status)) ??
    known.find((o) => o.live.status === 'DELIVERED' && now.getTime() - Date.parse(o.live.since) < DELIVERED_IS_NEWS_MS) ??
    null
  );
}
