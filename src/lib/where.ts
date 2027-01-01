import type { HostInstance } from 'react-native';

/** Where something is on the screen, in the window's own measure. */
export type Rect = { x: number; y: number; width: number; height: number };

/** A phone that has not said by then will not, and what was waiting goes on without. */
const PATIENCE = 120;

/**
 * Where something is on the screen, or nothing when it cannot be said.
 *
 * It always answers. React Native does not call back for a view that has just
 * gone, and what waits for this is not only a movement: it is the search page
 * opening, and an order the shop has already taken.
 */
export function whereIs(view: Pick<HostInstance, 'measureInWindow'> | null | undefined): Promise<Rect | null> {
  return new Promise((tell) => {
    if (!view) return tell(null);
    const late = setTimeout(() => tell(null), PATIENCE);
    view.measureInWindow((x, y, width, height) => {
      clearTimeout(late);
      tell(width ? { x, y, width, height } : null);
    });
  });
}
