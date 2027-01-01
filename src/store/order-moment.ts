import { create } from 'zustand';

import type { Rect } from '@/store/basket-bar';

/** The page is covered, the tick is looked at, the page comes back (components/order-moment). */
export const COVER_MS = 320;
export const HOLD_MS = 560;
export const LIFT_MS = 420;

/**
 * An order has just been taken by the shop: where its button was, and since
 * when. Only ever set by the shop's answer — never by the press.
 */
export const useOrderMoment = create<{ now: { from: Rect; at: number } | null; start: (from: Rect) => void; clear: () => void }>()((set) => ({
  now: null,
  start: (from) => set({ now: { from, at: Date.now() } }),
  clear: () => set({ now: null }),
}));

/** How long until what is under it can be seen: the ticket waits that long to be printed. */
export function coveredFor(): number {
  const now = useOrderMoment.getState().now;
  return now ? Math.max(0, now.at + COVER_MS + HOLD_MS - Date.now()) : 0;
}
