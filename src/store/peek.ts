import { useId, useRef } from 'react';
import type { HostInstance } from 'react-native';
import { create } from 'zustand';

import type { Product } from '@/api/catalogue';
import { feel } from '@/lib/haptics';
import { whereIs, type Rect } from '@/lib/where';
import { useBasketBar } from './basket-bar';

type State = {
  /** The part held, where it was, and which of the page's tiles it came from. */
  held: { part: Product; from: Rect; key: string } | null;
  hold: (held: State['held']) => void;
  let: () => void;
};

/** A part held under a finger (components/peek). */
export const usePeek = create<State>()((set) => ({
  held: null,
  hold: (held) => set({ held }),
  let: () => set({ held: null }),
}));

/**
 * What a part in a list needs to be picked up: where it is (`place`, on the
 * view that is lifted), the long press, and whether it is up at the moment —
 * its place on the page is then empty.
 */
export function usePickUp(part: Product) {
  const key = useId();
  const place = useRef<HostInstance>(null);
  const up = usePeek((s) => s.held?.key === key);
  const pickUp = async () => {
    const from = await whereIs(place.current);
    if (!from) return;
    feel.grab();
    useBasketBar.getState().hide();
    usePeek.getState().hold({ part, key, from });
  };
  return { place, up, pickUp };
}
