import type { ImageTransition } from 'expo-image';
import { Easing, FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeOut, FadeOutLeft, FadeOutRight, LinearTransition, ReduceMotion, ZoomIn, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';

export { between, landing, rubber, sprung } from './curves';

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
  /** A key let go: up past its place by a hair, and down onto it. */
  key: { duration: 340, dampingRatio: 0.5, reduceMotion: ReduceMotion.System },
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

/** How long a key takes to go down. Shorter than the shortest tap, so that every one of them is seen. */
export const KEY_DOWN = 70;

/** How long a choice is looked at, made, before the sheet it was made in goes (hooks/use-seen). */
export const CHOICE_SEEN = 210;

/** An answer that comes sooner than this was there already, as far as anybody can see: it makes no entrance. */
export const AT_ONCE = 90;

/** A wait that is not the customer's own doing (a basket priced again) is only shown once it has lasted this long: shorter, and it is a flicker. */
export const LASTING = 280;

/** A picture read from the shop comes up on its plate. One the phone has in hand is simply there. */
export const PICTURE: ImageTransition = { duration: 220, effect: 'cross-dissolve', skipOnCacheHit: 'memory' };

/** A curve with the phone's own wish about motion already in it. */
export const timed = (duration: number, easing: WithTimingConfig['easing'] = Ease.settle): WithTimingConfig => ({ duration, easing, reduceMotion: ReduceMotion.System });

/**
 * For what joins a page, leaves it or gives way on it: `entering`, `exiting`
 * and `layout`. What is moved by one of them has no movement of its own.
 * There is one of each for the whole app: a delay put on it here or there
 * would be put on all of them.
 */
export const Move = {
  /** Gives way to what comes or goes beside it. */
  glides: LinearTransition.springify(Spring.smooth.duration).dampingRatio(1).reduceMotion(ReduceMotion.System),
  /** Words where there were none. */
  comes: FadeIn.duration(240).easing(Ease.inOut).reduceMotion(ReduceMotion.System),
  /** Words in the place of others: they wait for those to have all but gone (`goes`), so the two are never read one through the other. */
  follows: FadeIn.delay(90).duration(220).easing(Ease.inOut).reduceMotion(ReduceMotion.System),
  goes: FadeOut.duration(150).easing(Ease.inOut).reduceMotion(ReduceMotion.System),
  /** What stood for a page, under the page as it comes up over it: it holds until that one is there. */
  melts: FadeOut.duration(300).easing(Ease.leave).reduceMotion(ReduceMotion.System),
  /** A part of the page that an answer has just called for: from a little under its place. */
  rises: FadeInDown.duration(420).easing(Ease.settle).reduceMotion(ReduceMotion.System),
  /** One more in a row of them. */
  pops: ZoomIn.springify(Spring.bouncy.duration).dampingRatio(Spring.bouncy.dampingRatio).reduceMotion(ReduceMotion.System),
};

/**
 * One step after another in the same place: the one that is done goes off to
 * the side it was read from, and the next slides in from the side that
 * reading goes to; the other way round, if it is gone back to. A step that
 * can be left both ways only goes out (`Move.goes`): what leaves a page is
 * what it was when it was last drawn, before it knew which.
 */
export const stepIn = (way: 'on' | 'back', rtl: boolean) => ((way === 'on') === rtl ? FadeInLeft : FadeInRight).delay(90).duration(440).easing(Ease.settle).reduceMotion(ReduceMotion.System);
export const stepOut = (way: 'on' | 'back', rtl: boolean) => ((way === 'on') === rtl ? FadeOutRight : FadeOutLeft).duration(150).easing(Ease.inOut).reduceMotion(ReduceMotion.System);
