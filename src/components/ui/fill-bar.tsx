import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Ease, Spring, timed } from '@/lib/motion';
import { Spark } from './spark';

type Props = {
  /** 0 to 1. */
  share: number;
  from?: number;
  height?: number;
  tone?: 'accent' | 'success';
  /** How long it waits before it goes. */
  after?: number;
  /** A glint at its end once it is full. */
  spark?: boolean;
  /** It has just got to its end, in front of the customer. Not said of a bar that was full already. */
  onFull?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * How far along something is, as a bar that fills.
 *
 * It is a thing with a light along its top and not a coloured line. When it
 * goes further the light runs the length of it, and where it stops, if what
 * it was filling is full, there is a glint (`spark`). It is slid out from
 * behind its own window, never stretched: its end stays round and nothing is
 * laid out again.
 *
 * `from` is where it is when the page opens, when that is not where it is
 * going: a step taken just now fills in front of the customer's eyes; one
 * taken before is simply full.
 *
 * Decorative: what it says is said in words beside it.
 */
export function FillBar({ share, from = share, height = 8, tone = 'accent', after = 140, spark = false, onFull, style }: Props) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const [full, setFull] = useState(0);
  const along = useSharedValue(from);
  const light = useSharedValue(1);
  const last = useRef(from);
  const tell = useRef(onFull);
  useEffect(() => {
    tell.current = onFull;
  }, [onFull]);
  const arrived = useCallback(() => {
    setFull(Date.now());
    tell.current?.();
  }, []);
  useEffect(() => {
    if (last.current === share) return;
    const further = share > last.current;
    last.current = share;
    along.set(withDelay(after, withSpring(share, Spring.travel)));
    if (further && !still) {
      light.set(0);
      light.set(withDelay(after + 120, withTiming(1, timed(820, Ease.inOut))));
    }
  }, [share, after, still, along, light]);
  // Said as it is seen to get there: a spring takes half as long again to be quite still.
  useAnimatedReaction(
    () => along.get() > 0.992,
    (there, was) => {
      if (there && was === false) runOnJS(arrived)();
    },
  );
  const way = rtl ? 1 : -1;
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: `${way * (1 - along.get()) * 100}%` }] }));
  const run = useAnimatedStyle(() => ({ opacity: light.get() > 0 && light.get() < 1 ? 1 : 0, transform: [{ translateX: `${(rtl ? -1 : 1) * (light.get() * 130 - 65)}%` }] }));
  const radius = height / 2;
  const ink = tone === 'success' ? C.success : C.accent;
  return (
    <View style={[{ height }, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, styles.track, { borderRadius: radius }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: ink, overflow: 'hidden' }, fill]}>
          <View style={[styles.sheen, { left: radius, right: radius, top: height * 0.24, height: Math.max(1.5, height * 0.24), borderRadius: height }]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.light, run]} />
        </Animated.View>
      </View>
      {spark ? (
        <Animated.View style={[StyleSheet.absoluteFill, fill]}>
          <View style={[styles.end, { top: radius }, rtl ? { left: radius } : { right: radius }]}>
            <Spark times={full} color={ink} reach={height * 1.7} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  track: { overflow: 'hidden', backgroundColor: C.surfacePressed },
  sheen: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.38)' },
  light: { backgroundImage: 'linear-gradient(100deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.65) 50%, rgba(255,255,255,0) 70%)' },
  end: { position: 'absolute', width: 0, height: 0 },
}));
