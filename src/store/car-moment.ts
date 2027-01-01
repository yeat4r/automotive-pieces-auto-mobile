import { create } from 'zustand';

/**
 * A car that has just been put in the garage, until its card has come into
 * its place there (components/ui/arriving). Only ever a new one: choosing
 * again a car that was there already is not news.
 */
export const useCarMoment = create<{ just: string | null; came: (engineId: string) => void; settled: () => void }>()((set) => ({
  just: null,
  came: (engineId) => set({ just: engineId }),
  settled: () => set({ just: null }),
}));
