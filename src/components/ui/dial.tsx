import { Feather } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { familyFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { ltr } from '@/lib/format';
import { HELD } from '@/lib/text-size';
import { dialArc, dialColours, dialLength } from '@/lib/dashboard-art';
import { Ease, Move, Spring, timed } from '@/lib/motion';
import type { DialFace } from '@/lib/widget-faces';
import { Figure } from './figure';
import { Swap } from './swap';
import { Text } from './text';

const Needle = Animated.createAnimatedComponent(Path);

/**
 * One dial of the dashboard: the arc that is left, its figure in the
 * middle. The same drawing as on the home screen's widget
 * (lib/dashboard-art), here filling up as it comes into view. With
 * `ignition` it does what a car's needles do when the key turns: all the way
 * round, then back to what is true — each time its screen is come back to.
 * Still at once for a customer who asked for less motion.
 *
 * No figure (`dial` null): a dial at rest, for a number the owner has not
 * given. What it would count is drawn in its middle (`icon`), and the plus
 * stands where a dial opens.
 */
export function Dial({ dial, size, delay = 0, ignition = false, icon }: { dial: DialFace | null; size: number; delay?: number; ignition?: boolean; icon?: React.ComponentProps<typeof Feather>['name'] }) {
  const { C, dark } = useTheme();
  const { rtl } = useI18n();
  const w = size * 0.1;
  const r = size / 2 - w / 2 - size * 0.02;
  const c = size / 2;
  const whole = dialLength(r);
  const tone = dial?.tone ?? 'fine';
  const { track, fill } = dialColours(tone, dark ? 'dark' : 'light');
  const share = dial ? (dial.share > 0 ? Math.max(dial.share, 0.02) : 0) : 0;
  const badge = Math.round(size * 0.25);
  const drawn = useSharedValue(0);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const settle = withSpring(share, Spring.travel);
    drawn.set(withDelay(delay, ignition ? withSequence(withTiming(1, timed(560, Ease.inOut)), settle) : settle));
  }, [drawn, share, delay, ignition, focused]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: whole * (1 - drawn.get()) }));

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Path d={dialArc(c, r, 1)} fill="none" stroke={track} strokeWidth={w} strokeLinecap="round" />
        {share > 0 ? <Needle d={dialArc(c, r, 1)} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeDasharray={[whole, whole * 2]} animatedProps={props} /> : null}
      </Svg>
      <Swap of={dial ? 'figure' : 'sign'} style={[StyleSheet.absoluteFill, styles.middle]}>
        {dial ? (
          <>
            <Figure text={ltr(dial.value)} align="center" most={HELD} style={{ fontFamily: familyFor('headingStrong', rtl), fontSize: Math.round(size * (dial.value.length > 4 ? 0.2 : 0.27)), lineHeight: Math.round(size * 0.32), color: tone === 'late' ? C.danger : C.text, textAlign: 'center' }} />
            <Text numberOfLines={1} maxFontSizeMultiplier={HELD} style={{ fontFamily: familyFor('bodyMedium', rtl), fontSize: Math.max(10, Math.round(size * 0.115)), lineHeight: Math.max(13, Math.round(size * 0.15)), color: C.textMuted, textAlign: 'center' }}>
              {dial.unit}
            </Text>
          </>
        ) : icon ? (
          <Feather name={icon} size={Math.round(size * 0.27)} color={C.text} />
        ) : null}
      </Swap>
      {dial ? null : (
        <Animated.View exiting={Move.goes} style={[styles.add, { width: badge, height: badge, borderRadius: badge / 2, left: c - badge / 2, backgroundColor: C.ink }]}>
          <Feather name="plus" size={Math.round(badge * 0.62)} color={C.onInk} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  add: { position: 'absolute', bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
