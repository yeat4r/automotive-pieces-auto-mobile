import { useCallback, useEffect, useRef, useState } from 'react';

import { CHOICE_SEEN } from '@/lib/motion';

/**
 * A choice is seen made before the sheet it was made in goes.
 *
 * What is chosen changes at once; what it does to the sheet waits until the
 * tick has been written (components/ui/mark). A sheet that leaves under the
 * finger leaves the customer wondering which line it was.
 */
export function useSeen() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return useCallback((then: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(then, CHOICE_SEEN);
  }, []);
}

/**
 * The same, for a choice that changes the page under the sheet: another
 * language, another car. The line is ticked at once and the change is made as
 * the sheet goes; made first, everything turned over under the finger while
 * the tick was being written.
 *
 * Gives back what to show as chosen, and what to call when a line is pressed.
 */
export function useTicked<T>(value: T, apply: (next: T) => void): [T, (next: T) => void] {
  const [next, setNext] = useState<{ to: T } | null>(null);
  const seen = useSeen();
  const choose = (to: T) => {
    setNext({ to });
    seen(() => {
      setNext(null);
      apply(to);
    });
  };
  return [next ? next.to : value, choose];
}
