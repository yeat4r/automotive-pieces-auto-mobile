import { useId, useRef } from 'react';
import type { HostInstance } from 'react-native';
import { create } from 'zustand';

import type { Product } from '@/api/catalogue';
import { feel } from '@/lib/haptics';
import { useBasketBar, type Rect } from './basket-bar';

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
  const pickUp = () => {
    place.current?.measureInWindow((x, y, width, height) => {
      if (!width) return;
      feel.grab();
      useBasketBar.getState().hide();
      usePeek.getState().hold({ part, key, from: { x, y, width, height } });
    });
  };
  return { place, up, pickUp };
}
