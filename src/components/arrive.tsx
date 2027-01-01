import { useEffect, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { timed } from '@/lib/motion';
import { COMING, launchClock, useLaunch } from '@/store/launch';

/** What has already come in, this launch: coming back to a screen is not arriving. */
const seen = new Set<string>();

/**
 * A screen's first arrival: its pieces come up into place one after the
 * other, once. About a second, all told, and the page is live from its first
 * frame — nothing waits for it.
 *
 * The page the app opens on comes in with the launch screen's own clock, so
 * that what leaves and what arrives are one movement.
 */
export function useArrival(name: string): SharedValue<number> {
  const [opening] = useState(() => !useLaunch.getState().over);
  const own = useSharedValue(seen.has(name) ? 1 : 0);
  useEffect(() => {
    const come = () => {
      if (seen.has(name)) return;
      seen.add(name);
      if (!opening) own.set(withTiming(1, timed(COMING, Easing.linear)));
    };
    if (useLaunch.getState().over) return come();
    // Heard rather than read: the moment the launch screen goes is no moment to draw the page again.
    return useLaunch.subscribe((s) => {
      if (s.over) come();
    });
  }, [name, opening, own]);
  return opening ? launchClock : own;
}

/** The same clock for what has just happened on a page that was there already: sent, found, done. It starts as the piece it is for is drawn. */
export function useMoment(): SharedValue<number> {
  const come = useSharedValue(0);
  useEffect(() => {
    come.set(withTiming(1, timed(COMING, Easing.linear)));
  }, [come]);
  return come;
}

/** How much of the clock there is between one piece and the next. */
export const APART = 0.09;

/**
 * One piece of it, the `order`th to come up. `fade={false}` for one that is
 * Apple's own glass, which stops being glass under anything see-through.
 */
export function Arrive({ by, order, rise = 28, fade = true, style, children }: { by: Pick<SharedValue<number>, 'get'>; order: number; rise?: number; fade?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const from = order * APART;
  const moving = useAnimatedStyle(() => {
    const p = interpolate(by.get(), [from, from + 0.52], [0, 1], 'clamp');
    // Nearly all of the way at once, and the last of it slowly.
    const eased = 1 - (1 - p) ** 5;
    return { opacity: fade ? Math.min(1, p * 2.4) : 1, transform: [{ translateY: (1 - eased) * rise }] };
  });
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}
