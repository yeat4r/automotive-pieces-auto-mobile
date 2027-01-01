import { Feather } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { IconSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Ease, Spring, timed } from '@/lib/motion';

/** How far it swings, and how long each way takes. */
const FAR = 17;
const WAY = 105;
const swing = (to: number) => withTiming(to, timed(WAY, Ease.inOut));

/**
 * The bell of a switch that says "tell me": struck through while it is off,
 * and it rings once as it is turned on, from where it hangs. One that was on
 * already hangs still, unless it is only drawn because it has just been
 * turned on (`news`).
 */
export function Bell({ on, news = false, size = IconSize.medium }: { on: boolean; news?: boolean; size?: number }) {
  const { C } = useTheme();
  const still = useReducedMotion();
  const lit = useSharedValue(on && !news ? 1 : 0);
  const ring = useSharedValue(0);
  const was = useRef(on && !news);
  useEffect(() => {
    if (was.current === on) return;
    was.current = on;
    lit.set(withTiming(on ? 1 : 0, timed(160, Ease.inOut)));
    if (on && !still) ring.set(withSequence(swing(1), swing(-0.85), swing(0.6), swing(-0.35), withSpring(0, Spring.snappy)));
  }, [on, still, lit, ring]);
  const hangs = useAnimatedStyle(() => ({ opacity: lit.get(), transform: [{ rotate: `${ring.get() * FAR}deg` }] }));
  const struck = useAnimatedStyle(() => ({ opacity: 1 - lit.get() }));
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, struck]}>
        <Feather name="bell-off" size={size} color={C.text} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.hung, hangs]}>
        <Feather name="bell" size={size} color={C.success} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ hung: { transformOrigin: 'top' } });
