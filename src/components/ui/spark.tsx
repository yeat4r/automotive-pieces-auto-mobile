import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { Ease, timed } from '@/lib/motion';

const RAYS = 7;
const LIFE = 620;

/**
 * A glint where something has just been reached: a few rays out of a point,
 * gone as soon as they are seen. Smaller than the handful of paper
 * (ui/confetti `Burst`), which is for the one good thing on a page; this is
 * for the end of a bar.
 *
 * It plays each time `times` goes up, and never with reduced motion.
 */
export function Spark({ times, color, reach = 15 }: { times: number; color: string; /** How far its rays go. */ reach?: number }) {
  const still = useReducedMotion();
  if (!times || still) return null;
  return (
    <View key={times} style={styles.point} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rays color={color} reach={reach} />
    </View>
  );
}

function Rays({ color, reach }: { color: string; reach: number }) {
  const out = useSharedValue(0);
  useEffect(() => {
    out.set(withTiming(1, timed(LIFE, Ease.settle)));
  }, [out]);
  return Array.from({ length: RAYS }, (_, i) => <Ray key={i} turn={(360 / RAYS) * i - 90} out={out} color={color} reach={i % 2 ? reach * 0.72 : reach} />);
}

function Ray({ turn, out, color, reach }: { turn: number; out: SharedValue<number>; color: string; reach: number }) {
  const style = useAnimatedStyle(() => {
    const p = out.get();
    // It leaves as a dash, and is a dot by the time it has stopped.
    return { opacity: p < 0.45 ? 1 : 1 - (p - 0.45) / 0.55, transform: [{ rotate: `${turn}deg` }, { translateX: 3 + reach * p }, { scaleX: 1.9 - 1.4 * p }, { scaleY: 1 - 0.5 * p }] };
  });
  return <Animated.View style={[styles.ray, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  ray: { position: 'absolute', left: -2, top: -1.5, width: 4, height: 3, borderRadius: 1.5 },
});
