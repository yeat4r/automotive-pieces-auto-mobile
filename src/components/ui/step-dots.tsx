import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useI18n } from '@/i18n/provider';
import { Spring } from '@/lib/motion';

const DOT = 8;
const DASH = 22;
/** From one dot to the next: the same whichever is lit, so that none of them moves. */
const PITCH = 22;

/**
 * Which of a few steps one is at: dots, and a dash that goes from one to the
 * next. Its near end leaves first and its far end catches up, so it reaches
 * over and draws itself in again; the dots do not move. Two of the same dash,
 * one over the other, and nothing laid out again on the way.
 */
export function StepDots({ count, at, color, quiet, label }: { count: number; at: number; /** The dash. */ color: string; /** The dots. */ quiet: string; label: string }) {
  const { rtl } = useI18n();
  const lead = useSharedValue(at);
  const tail = useSharedValue(at);
  useEffect(() => {
    lead.set(withSpring(at, Spring.snappy));
    tail.set(withSpring(at, Spring.smooth));
  }, [at, lead, tail]);
  const way = rtl ? -PITCH : PITCH;
  const first = useAnimatedStyle(() => ({ transform: [{ translateX: lead.get() * way }] }));
  const second = useAnimatedStyle(() => ({ transform: [{ translateX: tail.get() * way }] }));
  const dash = [styles.dash, rtl ? { right: 0 } : { left: 0 }, { backgroundColor: color }];
  return (
    <View style={[styles.row, { width: DASH + (count - 1) * PITCH }]} accessible accessibilityLabel={label}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, { left: (DASH - DOT) / 2 + i * PITCH, backgroundColor: quiet }]} />
      ))}
      <Animated.View style={[dash, first]} />
      <Animated.View style={[dash, second]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: DOT },
  dot: { position: 'absolute', top: 0, width: DOT, height: DOT, borderRadius: DOT / 2 },
  dash: { position: 'absolute', top: 0, width: DASH, height: DOT, borderRadius: DOT / 2 },
});
