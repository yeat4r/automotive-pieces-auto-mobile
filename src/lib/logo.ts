import type { Rect } from './where';

/** The shop's logo as it is in its file (assets/images/logo-lockup.png): the gold hexagon, nothing for 25 pixels, the name over its red stroke. */
export const LOCKUP = { width: 1340, height: 240, hexagon: { x: 143.5, y: 120 }, between: 300 };

/**
 * The launch screen's picture is that same name alone, in the middle of a
 * square of 1024 (scripts/make-icons.mjs cuts both from one file). Laid over
 * the logo until the two agree, the square's middle is at this point of it
 * and one of its pixels is this many of the logo's.
 */
const NAME = { side: 1024, x: 826.4, y: 142.1, pixel: 1.6728 };

/** How a logo drawn in a box sits in it (`contain`): the size of one of its pixels, and what is left at the sides. */
export function lockupIn(box: { width: number; height: number }) {
  const pixel = Math.min(box.width / LOCKUP.width, box.height / LOCKUP.height);
  return { pixel, left: (box.width - LOCKUP.width * pixel) / 2, top: (box.height - LOCKUP.height * pixel) / 2 };
}

/**
 * Where the middle of the launch screen's square goes, and how small it has to
 * be, for its name to lie on the one in a logo drawn in `box`.
 */
export function nameOver(box: Rect, square: number) {
  const { pixel, left, top } = lockupIn(box);
  return { x: box.x + left + NAME.x * pixel, y: box.y + top + NAME.y * pixel, scale: (NAME.pixel * pixel * NAME.side) / square };
}
