import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { deviceStorage } from './storage';

/**
 * The parts this customer opened, on this phone, newest first.
 *
 * Only which ones: the price, the stock and the verdict are the shop's and
 * are asked for again each time they are shown (components/ui/recent-parts).
 */
const MAX_RECENT = 10;

type RecentParts = {
  ids: string[];
  add: (id: string) => void;
  clear: () => void;
};

export const useRecentParts = create<RecentParts>()(
  persist(
    (set, get) => ({
      ids: [],
      add: (id) => {
        if (get().ids[0] === id) return;
        set({ ids: [id, ...get().ids.filter((x) => x !== id)].slice(0, MAX_RECENT) });
      },
      clear: () => set({ ids: [] }),
    }),
    { name: 'apa-recent-parts', storage: createJSONStorage(() => deviceStorage) },
  ),
);
