import type { DeliveryMethod, Order, OrderStatus } from '@/api/orders';

import { arrivalWindow } from './arrival';
import type { DeliveryEstimate } from './delivery-estimate';

/**
 * What the phone keeps of an order it has read: its state, the day it
 * should arrive and when it was asked — nothing about the customer or the
 * parts. A widget sits on a locked phone's screen.
 */
export type LiveOrder = {
  status: OrderStatus;
  method: DeliveryMethod;
  /** The day promised with the order; without one, the shop's own delay counted from the moment it shipped. */
  estimate: DeliveryEstimate | null;
  late: boolean;
  /** When the shop moved it to this state (ISO). */
  since: string;
  /** When this phone last asked (ISO). */
  seenAt: string;
};

const tunisDay = (d: Date) => new Date(d.getTime() + 3_600_000).toISOString().slice(0, 10);

export function liveFrom(order: Order, delay: string | null = null, now = new Date()): LiveOrder {
  const since = order.history.filter((h) => h.status === order.status).at(-1)?.at ?? order.createdAt;
  const window = order.status === 'SHIPPED' ? arrivalWindow(since, delay) : null;
  return {
    status: order.status,
    method: order.deliveryMethod,
    estimate: order.deliveryMethod !== 'DELIVERY' ? null : (order.estimate ?? (window ? { from: tunisDay(window.from), to: tunisDay(window.to), window: null } : null)),
    late: Boolean(order.late),
    since,
    seenAt: now.toISOString(),
  };
}
