import { create } from 'zustand';

/** Where something is on the screen, in the window's own measure. */
export type Rect = { x: number; y: number; width: number; height: number };

/** A part that has just gone in, and where its picture was when it did. */
export type Added = { id: number; productId: string; slug: string | null; imageUrl: string | null; from: Rect | null };

type State = {
  /** The last thing that went into the basket, while the bar is there to say so. */
  now: Added | null;
  /** The parts touched last, the newest first: whose picture is on top of the pile. */
  recent: string[];
  /** One more each time the bar has gone down into the basket's tab: the tab feels it. */
  landed: number;
  /** Parts went in: the bar comes up, or stays and counts them. */
  show: (added: Omit<Added, 'id' | 'from'> & { from?: Rect | null }, others?: string[]) => void;
  hide: () => void;
  land: () => void;
};

let next = 1;

/**
 * The basket's bar (components/basket-bar): a few seconds over the tab bar
 * each time something goes in, whatever page it went in from.
 */
export const useBasketBar = create<State>()((set, get) => ({
  now: null,
  recent: [],
  landed: 0,
  show: ({ from = null, ...added }, others = []) => {
    const top = [added.productId, ...others];
    set({ now: { ...added, from, id: next++ }, recent: [...top, ...get().recent.filter((id) => !top.includes(id))].slice(0, 6) });
  },
  hide: () => {
    if (get().now) set({ now: null });
  },
  land: () => set({ landed: get().landed + 1 }),
}));
