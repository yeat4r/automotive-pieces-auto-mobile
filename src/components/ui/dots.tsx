import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { timed } from '@/lib/motion';

/** Once over the three of them, and a breath. */
const ROUND = 1050;
const APART = 0.15;

/**
 * The wait: three dots, each rising as the one before it comes down. The
 * app's only one — a button that is asking, a list with more to come — so a
 * wait is always the same small thing, and never a wheel of the phone's own.
 *
 * With reduced motion they are three dots, which still says "going on".
 */
export function Dots({ color, size = 5, label }: { color: string; size?: number; /** Said to a screen reader, where nothing around it says so. */ label?: string }) {
  const beat = useSharedValue(0);
  useEffect(() => {
    beat.set(withRepeat(withTiming(1, timed(ROUND, Easing.linear)), -1));
    return () => cancelAnimation(beat);
  }, [beat]);
  return (
    <View
      style={[styles.row, { gap: size * 0.7, height: size * 2.6 }]}
      accessible={Boolean(label)}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      {[0, 1, 2].map((i) => (
        <Dot key={i} beat={beat} place={i} color={color} size={size} />
      ))}
    </View>
  );
}

function Dot({ beat, place, color, size }: { beat: SharedValue<number>; place: number; color: string; size: number }) {
  const moving = useAnimatedStyle(() => {
    const at = beat.get() - place * APART;
    // Up and down in half the round, still for the rest of it.
    const up = at > 0 && at < 0.5 ? Math.sin(at * 2 * Math.PI) ** 2 : 0;
    return { opacity: 0.42 + 0.58 * up, transform: [{ translateY: -up * size * 0.8 }, { scale: 0.86 + 0.14 * up }] };
  });
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, moving]} />;
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' } });
