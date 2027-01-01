import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Order } from '@/api/orders';
import { liveFrom, type LiveOrder } from '@/lib/live-order';

import { deviceStorage } from './storage';

/**
 * Where each order was the last time the shop said so.
 *
 * Every screen that reads an order leaves its state here, and so does the
 * watch (components/order-watch). Three things are drawn from it without
 * asking again: the order card on Accueil, the home-screen widget, and "it
 * moved", which is only sayable against what was last seen.
 *
 * What is kept, and what is not, is in lib/live-order.
 */
type LiveOrders = {
  byRef: Record<string, LiveOrder>;
  /** `delay`: the shop's for this governorate ("24h"), when it is known. Use services/live-orders `noteOrder`, which looks it up. */
  see: (order: Order, delay?: string | null) => void;
  /** The orders whose arrival has been greeted on this phone: it is, once (hooks/use-greeting). */
  greeted: string[];
  greet: (ref: string) => void;
  /** Keep only these orders: what left "Mes commandes" leaves here too. */
  keepOnly: (refs: string[]) => void;
};

export const useLiveOrders = create<LiveOrders>()(
  persist(
    (set, get) => ({
      byRef: {},
      greeted: [],
      greet: (ref) => set({ greeted: [...get().greeted.filter((r) => r !== ref), ref] }),
      see: (order, delay) => set({ byRef: { ...get().byRef, [order.ref]: liveFrom(order, delay) } }),
      keepOnly: (refs) => {
        const keep = new Set(refs);
        const entries = Object.entries(get().byRef);
        if (entries.every(([ref]) => keep.has(ref))) return;
        set({ byRef: Object.fromEntries(entries.filter(([ref]) => keep.has(ref))), greeted: get().greeted.filter((ref) => keep.has(ref)) });
      },
    }),
    { name: 'apa-live-orders', storage: createJSONStorage(() => deviceStorage) },
  ),
);
