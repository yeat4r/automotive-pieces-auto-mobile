import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { deviceStorage } from './storage';

/** `auto` is the phone's own: dark in the evening on a phone set that way. */
export type AppearanceChoice = 'auto' | 'light' | 'dark';

/**
 * Day or night, as the customer left it (Compte → Apparence). On this phone
 * only: the one in the workshop and the one on the sofa need not agree.
 *
 * `hydrated` holds the first frame until the choice is read, so an app kept
 * dark never opens on a white flash (app/_layout).
 */
export const useAppearance = create<{ choice: AppearanceChoice; hydrated: boolean; choose: (choice: AppearanceChoice) => void }>()(
  persist(
    (set) => ({
      choice: 'auto',
      hydrated: false,
      choose: (choice) => set({ choice }),
    }),
    {
      name: 'apa-appearance',
      storage: createJSONStorage(() => deviceStorage),
      partialize: (s) => ({ choice: s.choice }),
      onRehydrateStorage: () => () => useAppearance.setState({ hydrated: true }),
    },
  ),
);
