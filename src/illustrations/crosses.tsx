import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Cross } from '@/lib/crosses';
import { Ease, timed } from '@/lib/motion';

/** They twinkle a few times as the drawing is met, and then are still: nothing moves for ever on a page being read. */
const TIMES = 4;

/** The artist's red crosses, each twinkling in its turn. `k`: how large the drawing they belong to is drawn. */
export function Crosses({ at, k = 1 }: { /** In the drawing's own measures, from its corner. */ at: Cross[]; k?: number }) {
  return at.map((cross, i) => <Twinkle key={`${cross.x}-${cross.y}`} cross={cross} k={k} order={i} />);
}

function Twinkle({ cross, k, order }: { cross: Cross; k: number; order: number }) {
  const { x, y, arm, line } = cross;
  const lit = useSharedValue(1);
  useEffect(() => {
    lit.set(
      withDelay(
        500 + order * 620,
        withRepeat(withSequence(withTiming(0, timed(360, Ease.inOut)), withTiming(1, timed(620, Ease.settle)), withTiming(1, timed(1300))), TIMES),
      ),
    );
  }, [lit, order]);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * lit.get(), transform: [{ scale: 0.45 + 0.55 * lit.get() }, { rotate: `${(1 - lit.get()) * 90}deg` }] }));
  const half = arm + line + 1;
  const d = `M${half} ${half - arm}V${half + arm}M${half - arm} ${half}H${half + arm}`;
  return (
    <Animated.View pointerEvents="none" style={[styles.cross, { left: (x - half) * k, top: (y - half) * k }, style]}>
      <Svg width={half * 2 * k} height={half * 2 * k} viewBox={`0 0 ${half * 2} ${half * 2}`}>
        <Path d={d} fill="none" stroke="#231f20" strokeWidth={line * 1.9} strokeLinecap="round" />
        <Path d={d} fill="none" stroke="#eb1d25" strokeWidth={line} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ cross: { position: 'absolute' } });
