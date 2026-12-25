import { create } from 'zustand';

/**
 * Whether the launch screen has gone, or is going. The home's first arrival
 * waits for it (components/arrive): played underneath, nobody would see it.
 */
export const useLaunch = create<{ over: boolean }>()(() => ({ over: false }));
