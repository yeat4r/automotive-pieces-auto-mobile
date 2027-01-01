import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dialArc, dialLength, SWEEP } from '@/lib/dashboard-art';
import { Ease, timed } from '@/lib/motion';

const SIZE = 42;
const C0 = SIZE / 2;
const R = 17;
const LENGTH = dialLength(R);
const Arc = Animated.createAnimatedComponent(Path);
/** How far the page comes down before the shop is asked, as the iPhone counts it. */
const PULL = 96;

/**
 * What is uncovered when a page is pulled down: a dial off the dashboard,
 * whose needle goes round with the thumb, and which revs while the shop is
 * read again (Zomato, Wise and Swiggy each have theirs; Open UI 1961183046,
 * 1585131760, 1839072206).
 *
 * The system still does the pulling, its room and its tap in the hand
 * (hooks/use-pull-refresh); only its spinner is not drawn.
 */
export function PullGauge({ y, busy, top, onPicture = false }: { /** How far the page has gone; less than nothing when it is pulled. */ y: SharedValue<number>; busy: boolean; top: number; /** Over a dark picture, at any hour. */ onPicture?: boolean }) {
  const { C } = useTheme();
  const still = useReducedMotion();
  const on = useSharedValue(0);
  const rev = useSharedValue(0);
  useEffect(() => {
    if (busy) {
      on.set(withTiming(1, timed(140)));
      rev.set(still ? 1 : withSequence(withTiming(1, timed(220)), withRepeat(withSequence(withTiming(0.52, timed(380, Ease.inOut)), withTiming(0.94, timed(340, Ease.inOut))), -1)));
      return () => cancelAnimation(rev);
    }
    rev.set(withTiming(1, timed(160)));
    on.set(withDelay(160, withTiming(0, timed(240))));
  }, [busy, still, on, rev]);
  const share = useDerivedValue(() => {
    const pulled = Math.min(1, Math.max(0, (-y.get() - 8) / (PULL - 8)));
    return pulled + (rev.get() - pulled) * on.get();
  });
  const there = useAnimatedStyle(() => {
    const out = Math.min(1, Math.max(0, -y.get() / 46));
    return { opacity: out, transform: [{ scale: 0.6 + 0.4 * out }] };
  });
  const filled = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - share.get()) }));
  const needle = useAnimatedStyle(() => ({ transform: [{ rotate: `${135 + SWEEP * share.get()}deg` }] }));
  const ink = onPicture ? Brand.white : C.text;
  return (
    <View pointerEvents="none" style={[styles.place, { top }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="pull-gauge">
      <Animated.View style={[styles.dial, there]}>
        <Svg width={SIZE} height={SIZE}>
          <Path d={dialArc(C0, R, 1)} fill="none" stroke={ink} strokeOpacity={onPicture ? 0.28 : 0.14} strokeWidth={4} strokeLinecap="round" />
          <Arc d={dialArc(C0, R, 1)} fill="none" stroke={C.accent} strokeWidth={4} strokeLinecap="round" strokeDasharray={[LENGTH, LENGTH * 2]} animatedProps={filled} />
        </Svg>
        <Animated.View style={[styles.turn, needle]}>
          <View style={[styles.needle, { backgroundColor: ink }]} />
        </Animated.View>
        <View style={[styles.hub, { backgroundColor: ink }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  dial: { width: SIZE, height: SIZE },
  turn: { ...StyleSheet.absoluteFill },
  needle: { position: 'absolute', left: C0, top: C0 - 1.25, width: 11.5, height: 2.5, borderRadius: 1.25 },
  hub: { position: 'absolute', left: C0 - 3.5, top: C0 - 3.5, width: 7, height: 7, borderRadius: 3.5 },
});
