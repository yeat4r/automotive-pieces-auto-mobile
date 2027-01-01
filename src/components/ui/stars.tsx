import { FontAwesome } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Ease, Spring, timed } from '@/lib/motion';
import { Burst } from './confetti';

const MOST = 5;
const SLOT = 52;
const SIZE = 34;
/** From one star to the next, when several light at once. */
const STEP = 45;
/** How high each goes, when they say thank you, and how long it takes it to get there. */
const HOP = 11;
const UP = 130;

/**
 * A mark out of five. One is tapped, or a finger slides along them; they
 * light one after the other up to it, each with its tap in the hand, and all
 * five are worth a handful of paper.
 *
 * `thanks`: once more each time the shop has taken the mark, and the ones
 * that are lit hop in turn.
 */
export function Stars({ value, onChange, disabled = false, thanks = 0 }: { value: number; onChange?: (value: number) => void; disabled?: boolean; thanks?: number }) {
  const { t, rtl } = useI18n();
  // Where the last mark was: what lights now starts from there.
  const [was, setWas] = useState(value);
  const [now, setNow] = useState(value);
  if (value !== now) {
    setWas(now);
    setNow(value);
  }
  const [cheer, setCheer] = useState(0);
  const choose = (n: number) => {
    if (n === value) return;
    feel.tick();
    if (n === MOST) setCheer((c) => c + 1);
    onChange?.(n);
  };
  const slide = usePanGesture({
    enabled: !disabled,
    activeOffsetX: [-8, 8],
    failOffsetY: [-16, 16],
    onUpdate: (e) => {
      const at = Math.max(1, Math.min(MOST, Math.ceil(e.x / SLOT)));
      runOnJS(choose)(rtl ? MOST + 1 - at : at);
    },
  });
  return (
    <GestureHandlerRootView style={styles.root}>
      <GestureDetector gesture={slide}>
        <View style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]} accessibilityRole="radiogroup">
          {Array.from({ length: MOST }, (_, i) => i + 1).map((n) => (
            <Pressable key={n} disabled={disabled} accessibilityRole="radio" accessibilityState={{ checked: value === n, disabled }} aria-checked={value === n} accessibilityLabel={t('rating.star', { n })} onPress={() => choose(n)} style={styles.slot}>
              <Star on={n <= value} after={Math.max(0, n - was - 1) * STEP} thanks={n <= value ? thanks : 0} order={n - 1} />
              {n === MOST && cheer ? <Burst key={cheer} on /> : null}
            </Pressable>
          ))}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

function Star({ on, after, thanks, order }: { on: boolean; after: number; thanks: number; order: number }) {
  const { C } = useTheme();
  const lit = useSharedValue(on ? 1 : 0);
  const hop = useSharedValue(0);
  useEffect(() => {
    if (thanks) hop.set(withDelay(order * STEP * 1.6, withSequence(withTiming(1, timed(UP, Ease.settle)), withSpring(0, Spring.bouncy))));
  }, [thanks, order, hop]);
  const bow = useAnimatedStyle(() => ({ transform: [{ translateY: -HOP * hop.get() }] }));
  useEffect(() => {
    lit.set(withDelay(on ? after : 0, withSpring(on ? 1 : 0, on ? Spring.bouncy : Spring.leave)));
  }, [on, after, lit]);
  const full = useAnimatedStyle(() => ({ opacity: Math.min(1, lit.get() * 3), transform: [{ scale: 0.3 + 0.7 * lit.get() }, { rotate: `${(1 - lit.get()) * -40}deg` }] }));
  return (
    <Animated.View style={[styles.star, bow]}>
      <FontAwesome name="star-o" size={SIZE} color={C.textFaint} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.star, full]}>
        <FontAwesome name="star" size={SIZE} color={Brand.gold500} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'center' },
  row: { width: SLOT * MOST },
  slot: { width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  star: { alignItems: 'center', justifyContent: 'center' },
});
