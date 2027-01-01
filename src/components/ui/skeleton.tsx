import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, makeMutable, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { AT_ONCE, Ease, Move, timed } from '@/lib/motion';

/** One pass of the light over the page, and the breath it leaves. */
const PASS = 1500;
/** How far the light leans: what is lower is reached a little later. */
const LEAN = 0.36;

/** The one light there is, and how many blocks are under it. */
const light = makeMutable(0);
let under = 0;

/**
 * The shape of the content, while the content is on its way.
 *
 * A skeleton beats a spinner here because the customer's eye can settle on
 * where the price and the name will be before they arrive, and because a
 * spinner in the middle of an empty screen says "wait" without saying what
 * for. It must match the real layout closely enough that nothing jumps when
 * the data lands — a skeleton of the wrong height is worse than none.
 *
 * A light passes over the page, as over a car's paint, and it is one light:
 * each block knows where it stands and is lit as the beam gets to it, from
 * the side the page is read from and the top first. Every block had its own,
 * and they blinked each to its own time. With "Reduce Motion" switched on the
 * light stays off and the blocks are simply there.
 */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const screen = useWindowDimensions();
  const block = useRef<HostInstance>(null);
  const left = useSharedValue(0);
  const top = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    if (++under === 1) {
      light.set(0);
      light.set(withRepeat(withTiming(1, timed(PASS, Easing.linear)), -1, false, undefined, ReduceMotion.System));
    }
    return () => {
      if (--under === 0) cancelAnimation(light);
    };
  }, [still]);

  const beam = screen.width * 0.6;
  const way = screen.width + beam + screen.height * LEAN;
  const shine = useAnimatedStyle(() => {
    const gone = light.get() * way - top.get() * LEAN;
    return { transform: [{ translateX: (rtl ? screen.width - gone : gone - beam) - left.get() }] };
  });

  return (
    <View
      ref={block}
      onLayout={() =>
        block.current?.measureInWindow((x, y) => {
          left.set(x);
          top.set(y);
        })
      }
      style={[styles.block, style]}
    >
      {still ? null : <Animated.View style={[styles.light, { width: beam }, shine]} />}
    </View>
  );
}

/**
 * What stands for the content, until it comes: nothing for the first tenth of
 * a second, so that an answer already here is not announced by a flash of
 * grey. The screen reader is told by the page, once, and not by each piece
 * of it.
 *
 * `leaves`: it holds under the content as that comes up, and goes out then.
 * Not in the row of a list, which is gone itself by then.
 */
export function Ghost({ leaves = false, style, children }: { leaves?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const there = useSharedValue(0);
  useEffect(() => {
    there.set(withDelay(AT_ONCE, withTiming(1, timed(200, Ease.inOut))));
  }, [there]);
  const shown = useAnimatedStyle(() => ({ opacity: there.get() }));
  const grey = (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none" style={[style, shown]}>
      {children}
    </Animated.View>
  );
  // What is moved by its way out has no movement of its own: one in the other.
  return leaves ? <Animated.View exiting={Move.melts}>{grey}</Animated.View> : grey;
}

const useStyles = themed(({ C }) => ({
  block: { backgroundColor: C.surface, borderRadius: Spacing.one, overflow: 'hidden' },
  light: { ...StyleSheet.absoluteFill, right: undefined, backgroundImage: `linear-gradient(100deg, rgba(255,255,255,0) 8%, ${C.shimmer} 50%, rgba(255,255,255,0) 92%)` },
}));
