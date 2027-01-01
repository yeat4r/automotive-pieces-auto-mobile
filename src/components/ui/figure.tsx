import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { timed } from '@/lib/motion';
import { Text } from './text';

/** Figures all the same width, so the others stand still while one turns. */
const TABULAR = { fontVariant: ['tabular-nums' as const], writingDirection: 'ltr' as const };
const TURN = 560;
/** With a larger text setting: always one line, so no further than a price has room for. */
const MOST = 1.3;

/**
 * A figure that turns over to its new value, as a mileage counter does: the
 * digits that change roll, the last one first, and the rest do not move. Up
 * when it grows, down when it shrinks — so a glance says which way the
 * basket went.
 *
 * At rest it is one plain line of text, which is what a screen reader and a
 * customer copying a price find; the rolling digits are drawn over it for
 * about half a second and are then gone. With reduced motion it simply
 * changes.
 */
export function Figure({ text, style, align = 'left', most = MOST, testID }: { text: string; style?: StyleProp<TextStyle>; align?: 'left' | 'right' | 'center'; /** How much larger a phone's text setting may make it, where there is less room than that. */ most?: number; testID?: string }) {
  const [last, setLast] = useState(text);
  const [turn, setTurn] = useState<{ from: string; to: string } | null>(null);
  // Adjusted during render: the old digits are over the new ones from the very frame they change in.
  if (text !== last) {
    setLast(text);
    if (/\d/.test(last) && /\d/.test(text)) setTurn({ from: last, to: text });
  }
  return (
    <View style={{ alignSelf: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center' }}>
      <Text numberOfLines={1} maxFontSizeMultiplier={most} testID={testID} style={[style, TABULAR, turn && styles.under]}>
        {text}
      </Text>
      {turn ? <Rolling key={`${turn.from}>${turn.to}`} {...turn} style={style} align={align} most={most} onEnd={() => setTurn(null)} /> : null}
    </View>
  );
}

const amount = (s: string) => Number(s.replace(/[^\d,]/g, '').replace(',', '.')) || 0;

function Rolling({ from, to, style, align, most, onEnd }: { from: string; to: string; style?: StyleProp<TextStyle>; align: 'left' | 'right' | 'center'; most: number; onEnd: () => void }) {
  // Its own, and new with each turn: the first frame shows the old digits, never the new ones.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      withTiming(1, timed(TURN, Easing.linear), (done) => {
        if (done) runOnJS(onEnd)();
      }),
    );
    // Once, as it appears: `onEnd` only takes it away again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const up = amount(to) >= amount(from);
  const length = Math.max(from.length, to.length);
  // Matched from the end: units under units, whatever the length on either side.
  const cells = Array.from({ length }, (_, i) => ({ was: from[from.length - length + i] ?? '', is: to[to.length - length + i] ?? '' }));
  // The last digit to change goes first, and the ones before it follow.
  const turning = cells.map((c, i) => (c.was === c.is ? -1 : i)).filter((i) => i >= 0);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.row, { justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center' }]}
    >
      {cells.map((c, i) => (c.was === c.is ? <Text key={i} maxFontSizeMultiplier={most} style={[style, TABULAR]}>{c.is}</Text> : <Cell key={i} {...c} most={most} place={turning.length - 1 - turning.indexOf(i)} up={up} progress={progress} style={style} />))}
    </View>
  );
}

function Cell({ was, is, place, up, progress, style, most }: { was: string; is: string; place: number; up: boolean; progress: SharedValue<number>; style?: StyleProp<TextStyle>; most: number }) {
  const start = Math.min(0.42, place * 0.12);
  const eased = (p: number) => {
    'worklet';
    const t = interpolate(p, [start, start + 0.58], [0, 1], 'clamp');
    return 1 - (1 - t) ** 4;
  };
  const arriving = useAnimatedStyle(() => {
    const p = eased(progress.get());
    return { opacity: p, transform: [{ translateY: `${(up ? 1 : -1) * (1 - p) * 80}%` }] };
  });
  const leaving = useAnimatedStyle(() => {
    const p = eased(progress.get());
    return { opacity: 1 - p, transform: [{ translateY: `${(up ? -1 : 1) * p * 80}%` }] };
  });
  return (
    <View>
      <Animated.View style={arriving}>
        <Text maxFontSizeMultiplier={most} style={[style, TABULAR]}>{is}</Text>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, leaving]}>
        <Text maxFontSizeMultiplier={most} style={[style, TABULAR]}>{was}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  under: { opacity: 0 },
  row: { flexDirection: 'row', overflow: 'hidden' },
});
