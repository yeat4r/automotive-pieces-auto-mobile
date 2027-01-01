// The sums behind lib/motion: plain numbers, so the tests can measure them. Screens take them from there.

/**
 * Where one of those springs is after so many milliseconds, 0 to 1. For
 * pieces that keep to one clock instead of being let go one by one: the
 * launch screen and the page under it come from the same count of time, so
 * neither can be late for the other (store/launch). The same spring as
 * `withSpring` with the same words: 8.25 is what its own sum comes to for
 * one that is still at the end of its time.
 */
export const sprung = (elapsed: number, { duration, dampingRatio: give }: { duration: number; dampingRatio: number }) => {
  'worklet';
  if (elapsed <= 0) return 0;
  const gone = (8.25 * elapsed) / duration;
  const left = Math.exp(-gone);
  if (give >= 1) return 1 - left * (1 + gone);
  const swing = Math.sqrt(1 - give * give) / give;
  return 1 - left * (Math.cos(gone * swing) + Math.sin(gone * swing) / swing);
};

/** From 0 at `from` to 1 at `to`, softly at both ends. On a clock too. */
export const between = (elapsed: number, from: number, to: number) => {
  'worklet';
  const p = Math.min(1, Math.max(0, (elapsed - from) / (to - from)));
  return p * p * (3 - 2 * p);
};

/**
 * Where something let go at this speed would come to rest by itself. What it
 * does next is decided on that and not on where the finger left it: a short
 * quick flick is as clear as a long slow drag.
 */
export const landing = (at: number, velocity: number) => {
  'worklet';
  return at + velocity * 0.2;
};

/**
 * How far something goes when it is pulled past its end: less and less, and
 * never further than `most`. The system's own scroll views use this curve.
 */
export const rubber = (pulled: number, most: number) => {
  'worklet';
  return (1 - 1 / ((pulled * 0.55) / most + 1)) * most;
};
