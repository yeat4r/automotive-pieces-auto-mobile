import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Brand, familyFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { dialArc, dialColours, dialLength, type Ground } from '@/lib/dashboard-art';
import type { DialFace } from '@/lib/widget-faces';
import { Text } from './text';

const Needle = Animated.createAnimatedComponent(Path);

/**
 * One dial of the dashboard: the arc that is left, its figure in the
 * middle. The same drawing as on the home screen's widget
 * (lib/dashboard-art), here filling up as it comes into view, the way a
 * car's needles sweep when the key turns. Still at once for a customer who
 * asked for less motion.
 *
 * No figure (`dial` null): an empty dial, its track dashed, for a date the
 * owner has not given.
 */
export function Dial({ dial, size, ground: on, delay = 0 }: { dial: DialFace | null; size: number; /** What it lies on; the page's own light unless said otherwise. */ ground?: Ground; delay?: number }) {
  const { C, scheme } = useTheme();
  const ground = on ?? scheme;
  const { rtl } = useI18n();
  const w = size * 0.1;
  const r = size / 2 - w / 2 - size * 0.02;
  const c = size / 2;
  const whole = dialLength(r);
  const tone = dial?.tone ?? 'fine';
  const { track, fill } = dialColours(tone, ground);
  const share = dial ? (dial.share > 0 ? Math.max(dial.share, 0.02) : 0) : 0;
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.set(withDelay(delay, withTiming(share, { duration: 700, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System })));
  }, [drawn, share, delay]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: whole * (1 - drawn.get()) }));

  const ink = tone === 'late' ? (ground === 'dark' ? '#ff9aa6' : C.danger) : ground === 'dark' ? Brand.white : C.text;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Path d={dialArc(c, r, 1)} fill="none" stroke={track} strokeWidth={dial ? w : w * 0.5} strokeLinecap="round" strokeDasharray={dial ? undefined : [1, w * 0.9]} />
        {share > 0 ? <Needle d={dialArc(c, r, 1)} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeDasharray={[whole, whole * 2]} animatedProps={props} /> : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.middle]}>
        {dial ? (
          <>
            <Text numberOfLines={1} style={{ fontFamily: familyFor('headingStrong', rtl), fontSize: Math.round(size * (dial.value.length > 4 ? 0.2 : 0.27)), lineHeight: Math.round(size * 0.32), color: ink, textAlign: 'center' }}>
              {dial.value}
            </Text>
            <Text numberOfLines={1} style={{ fontFamily: familyFor('bodyMedium', rtl), fontSize: Math.max(10, Math.round(size * 0.115)), lineHeight: Math.max(13, Math.round(size * 0.15)), color: ground === 'dark' ? '#b7c3dc' : C.textMuted, textAlign: 'center' }}>
              {dial.unit}
            </Text>
          </>
        ) : (
          <Text style={{ fontFamily: familyFor('bodyMedium', false), fontSize: Math.round(size * 0.34), lineHeight: Math.round(size * 0.42), color: ground === 'dark' ? '#b7c3dc' : C.textMuted, textAlign: 'center' }}>+</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ middle: { alignItems: 'center', justifyContent: 'center' } });
