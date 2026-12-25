import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { dialArc, dialColours, dialLength } from '@/lib/dashboard-art';
import { Ease } from '@/lib/motion';

const Needle = Animated.createAnimatedComponent(Path);

/**
 * Something is on its way: one of the app's own dials, its gold going round
 * and back as a car's needles do when the key turns — where every other app
 * has a grey wheel. With reduced motion, the phone's own indicator, which
 * knows how the customer wants it.
 */
export function Gauge({ size = 48 }: { size?: number }) {
  const { C, dark } = useTheme();
  const still = useReducedMotion();
  const w = size * 0.11;
  const c = size / 2;
  const r = c - w / 2 - 1;
  const whole = dialLength(r);
  const share = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const ease = Ease.inOut;
    share.set(withRepeat(withSequence(withTiming(1, { duration: 760, easing: ease }), withDelay(60, withTiming(0.04, { duration: 680, easing: ease }))), -1));
    return () => cancelAnimation(share);
  }, [share, still]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: whole * (1 - share.get()) }));
  if (still) return <ActivityIndicator color={C.text} />;
  const { track, fill } = dialColours('soon', dark ? 'dark' : 'light');
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Path d={dialArc(c, r, 1)} fill="none" stroke={track} strokeWidth={w} strokeLinecap="round" />
      <Needle d={dialArc(c, r, 1)} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeDasharray={[whole, whole * 2]} animatedProps={props} />
    </Svg>
  );
}
