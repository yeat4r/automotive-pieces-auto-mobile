import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Palettes, Radius, Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';

/**
 * The shape of the content, while the content is on its way.
 *
 * A skeleton beats a spinner here because the customer's eye can settle on
 * where the price and the name will be before they arrive, and because a
 * spinner in the middle of an empty screen says "wait" without saying what
 * for. It must match the real layout closely enough that nothing jumps when
 * the data lands — a skeleton of the wrong height is worse than none.
 *
 * A light passes over it, as over a car's paint: something is coming, from
 * that side. With "Reduce Motion" switched on, the light stays off and the
 * blocks are simply there. The screen still says the same thing; it just
 * stops moving.
 */
export function Skeleton({ style, onNavy = false }: { style?: ViewStyle; /** On a card that is navy by day too. */ onNavy?: boolean }) {
  const styles = useStyles();
  const still = useReducedMotion();
  const pass = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    pass.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, false, undefined, ReduceMotion.System));
    return () => cancelAnimation(pass);
  }, [still, pass]);

  const light = useAnimatedStyle(() => ({ transform: [{ translateX: `${pass.get() * 240 - 120}%` }] }));

  return (
    <View style={[styles.block, onNavy && styles.navy, style]}>
      {still ? null : <Animated.View style={[StyleSheet.absoluteFill, onNavy ? styles.lightOnNavy : styles.light, light]} />}
    </View>
  );
}

/** A list of product-card-shaped placeholders. */
export function ProductListSkeleton({ rows = 4 }: { rows?: number }) {
  const styles = useStyles();
  return (
    <View style={styles.list}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.card}>
          <Skeleton style={styles.art} />
          <View style={styles.lines}>
            <Skeleton style={{ width: '35%', height: 10 }} />
            <Skeleton style={{ width: '85%', height: 14 }} />
            <Skeleton style={{ width: '55%', height: 20, borderRadius: Radius.tile }} />
            <Skeleton style={{ width: '45%', height: 18 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const pass = (shimmer: string) => `linear-gradient(100deg, rgba(255,255,255,0) 12%, ${shimmer} 50%, rgba(255,255,255,0) 88%)`;

const useStyles = themed(({ C }) => ({
  block: {
    backgroundColor: C.surface,
    borderRadius: Spacing.one,
    overflow: 'hidden',
  },
  navy: { backgroundColor: 'rgba(255,255,255,0.1)' },
  light: { backgroundImage: pass(C.shimmer) },
  lightOnNavy: { backgroundImage: pass(Palettes.dark.shimmer) },
  list: {
    gap: Spacing.two,
  },
  card: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
    backgroundColor: C.card,
  },
  art: {
    width: 72,
    height: 72,
    borderRadius: Radius.tile,
  },
  lines: {
    flex: 1,
    gap: Spacing.two,
    justifyContent: 'center',
  },
}));
