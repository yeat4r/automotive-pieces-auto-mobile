import { Easing, ReduceMotion, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';

/**
 * How things move, in one place.
 *
 * What a finger starts is a spring: it takes up the speed it is given, it can
 * be caught half way and sent back, and it never stops dead. They are iOS's
 * own, by the names SwiftUI gives them, written the way SwiftUI writes
 * them — how long it feels, and how much it gives — rather than as a mass on
 * a coil. What happens by itself (a light coming up, a page arriving) follows
 * a curve that starts fast and takes its time to end.
 *
 * All of it runs on the UI thread, and all of it stands still for a phone set
 * to reduce motion.
 */
export const Spring = {
  /** Comes to rest without a bounce: sheets, bars, a page giving way. */
  smooth: { duration: 420, dampingRatio: 1, reduceMotion: ReduceMotion.System },
  /** Quick, with the least give: a press, a tick, a thumb in its track. */
  snappy: { duration: 300, dampingRatio: 0.86, reduceMotion: ReduceMotion.System },
  /** Under the finger: there before it has finished pressing. */
  press: { duration: 160, dampingRatio: 1, reduceMotion: ReduceMotion.System },
  /** Over a distance: a truck up its road, a needle to its figure, a drawing into its place. */
  travel: { duration: 820, dampingRatio: 0.94, reduceMotion: ReduceMotion.System },
  /** Out of the screen: the same, and it does not come back a hair at the end. */
  leave: { duration: 300, dampingRatio: 1, overshootClamping: true, reduceMotion: ReduceMotion.System },
  /** For the one thing on a screen that is good news. */
  bouncy: { duration: 480, dampingRatio: 0.68, reduceMotion: ReduceMotion.System },
} satisfies Record<string, WithSpringConfig>;

export const Ease = {
  /** Nearly all of the way at once, and the last of it slowly: what arrives. */
  settle: Easing.bezier(0.16, 1, 0.3, 1),
  /** From one state to another, with nothing to say about either end: a colour, a light going. */
  inOut: Easing.bezier(0.45, 0, 0.2, 1),
  /** What leaves: slowly, then gone. */
  leave: Easing.bezier(0.4, 0, 1, 1),
};

/** A curve with the phone's own wish about motion already in it. */
export const timed = (duration: number, easing: WithTimingConfig['easing'] = Ease.settle): WithTimingConfig => ({ duration, easing, reduceMotion: ReduceMotion.System });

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
