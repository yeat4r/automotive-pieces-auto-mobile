import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { timed } from '@/lib/motion';
import { useLaunch } from '@/store/launch';

/** What has already come in, this launch: coming back to a screen is not arriving. */
const seen = new Set<string>();

/**
 * A screen's first arrival: its pieces come up into place one after the
 * other, once, as the launch screen lifts. About a second, all told, and the
 * page is live from its first frame — nothing waits for it.
 */
export function useArrival(name: string): SharedValue<number> {
  const over = useLaunch((s) => s.over);
  const progress = useSharedValue(seen.has(name) ? 1 : 0);
  useEffect(() => {
    if (!over || seen.has(name)) return;
    seen.add(name);
    progress.set(withTiming(1, timed(1200, Easing.linear)));
  }, [over, name, progress]);
  return progress;
}

/**
 * One piece of it, the `order`th to come up. `fade={false}` for one that is
 * Apple's own glass, which stops being glass under anything see-through.
 */
export function Arrive({ by, order, rise = 28, fade = true, style, children }: { by: SharedValue<number>; order: number; rise?: number; fade?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const from = order * 0.09;
  const moving = useAnimatedStyle(() => {
    const p = interpolate(by.get(), [from, from + 0.52], [0, 1], 'clamp');
    // Nearly all of the way at once, and the last of it slowly.
    const eased = 1 - (1 - p) ** 5;
    return { opacity: fade ? Math.min(1, p * 2.4) : 1, transform: [{ translateY: (1 - eased) * rise }] };
  });
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}
