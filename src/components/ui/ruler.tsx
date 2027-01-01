import { useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import { familyFor } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { feel } from '@/lib/haptics';
import { landing, rubber, Spring } from '@/lib/motion';
import { HELD } from '@/lib/text-size';
import { Text } from './text';

const TALL = 74;
/** The room one mark takes, and how many make a numbered one. */
const MARK = 11;
const TENTH = 10;
const BLOCK = MARK * TENTH;

/**
 * A rule to pull under a needle: for a figure a little further on than the
 * last one, which is what a mileage is. It goes on at the speed it is thrown
 * and stops on a mark, each of them felt as it passes. `from` is marked on it,
 * so how far has been come is a distance that can be seen.
 *
 * For the eye and the thumb: the same figure can be typed.
 */
export function Ruler({ value, step, most, from, onMove }: { value: SharedValue<number>; /** What one mark is worth. */ step: number; most: number; from: number; onMove: (value: number) => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const held = useSharedValue(0);
  // Under the thumb, or still going where it was thrown: a figure typed meanwhile is not the rule's to tell.
  const pulled = useSharedValue(false);
  const perPoint = step / MARK;

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-18, 18],
    onActivate: () => {
      cancelAnimation(value);
      pulled.set(true);
      held.set(value.get());
      runOnJS(feel.grab)();
    },
    onUpdate: (e) => {
      const at = held.get() - e.translationX * perPoint;
      value.set(at < 0 ? -rubber(-at, step * 4) : Math.min(most, at));
    },
    onDeactivate: (e) => {
      const to = Math.round(landing(value.get(), -e.velocityX * perPoint * 1.6) / step) * step;
      value.set(
        withSpring(Math.max(0, Math.min(most, to)), Spring.travel, () => {
          pulled.set(false);
        }),
      );
    },
  });

  // The number under the needle, told as it changes: what is written beside it follows the thumb.
  const [near, setNear] = useState(Math.round(from / (step * TENTH)));
  const passed = (n: number) => {
    feel.glide();
    onMove(n * step);
  };
  useAnimatedReaction(
    () => Math.round(value.get() / step),
    (n, before) => {
      if (before !== null && n !== before && pulled.get()) runOnJS(passed)(Math.max(0, n));
    },
  );
  useAnimatedReaction(
    () => Math.round(value.get() / (step * TENTH)),
    (n, before) => {
      if (before !== null && n !== before) runOnJS(setNear)(n);
    },
  );

  const side = Math.ceil(width / BLOCK / 2) + 1;
  // One block of marks, slid under itself: the rule has no end to draw.
  const marks = useAnimatedStyle(() => ({ transform: [{ translateX: -((((value.get() / step) % TENTH) + TENTH) % TENTH) * MARK }] }));
  const scale = useAnimatedStyle(() => ({ transform: [{ translateX: width / 2 - (value.get() / step) * MARK }] }));
  return (
    <GestureDetector gesture={pan}>
      <View style={styles.window} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="ruler">
        {width ? (
          <>
            <Animated.View style={[styles.marks, { left: width / 2 - side * BLOCK, width: side * 2 * BLOCK }, marks]}>
              <Svg width={side * 2 * BLOCK} height={TALL}>
                {Array.from({ length: side * 2 * TENTH + 1 }, (_, i) => {
                  const big = i % TENTH === 0;
                  const half = i % TENTH === TENTH / 2;
                  return <Line key={i} x1={i * MARK} x2={i * MARK} y1={big ? 8 : half ? 14 : 18} y2={34} stroke={big ? C.text : C.textFaint} strokeWidth={big ? 2 : 1.5} strokeLinecap="round" />;
                })}
              </Svg>
            </Animated.View>
            <Animated.View style={[styles.scale, scale]}>
              {from > 0 ? <View style={[styles.last, { left: (from / step) * MARK - 3 }]} /> : null}
              {Array.from({ length: side * 2 + 1 }, (_, i) => near - side + i)
                .filter((n) => n >= 0)
                .map((n) => (
                  <View key={n} style={[styles.number, { left: n * BLOCK - NUMBER / 2 }]}>
                    <Text maxFontSizeMultiplier={HELD} style={[styles.figure, { fontFamily: familyFor('bodyMedium', false) }]}>
                      {new Intl.NumberFormat('fr-FR').format(n * step * TENTH)}
                    </Text>
                  </View>
                ))}
            </Animated.View>
            <View style={[styles.edge, styles.left]} />
            <View style={[styles.edge, styles.right]} />
            <View style={[styles.needle, { left: width / 2 - 2 }]} />
          </>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const NUMBER = 80;

const useStyles = themed(({ C }) => ({
  window: { height: TALL, overflow: 'hidden' },
  marks: { position: 'absolute', top: 0 },
  scale: { position: 'absolute', top: 0, left: 0, height: TALL },
  number: { position: 'absolute', top: 44, width: NUMBER, alignItems: 'center' },
  figure: { fontSize: 12.5, lineHeight: 17, color: C.textMuted, fontVariant: ['tabular-nums'] },
  // Where the last reading was.
  last: { position: 'absolute', top: 37, width: 6, height: 6, borderRadius: 3, backgroundColor: C.textFaint },
  needle: { position: 'absolute', top: 2, width: 4, height: 38, borderRadius: 2, backgroundColor: C.accent },
  edge: { position: 'absolute', top: 0, bottom: 0, width: 46 },
  left: { left: 0, backgroundImage: `linear-gradient(90deg, ${C.card} 0%, ${C.card}00 100%)` },
  right: { right: 0, backgroundImage: `linear-gradient(270deg, ${C.card} 0%, ${C.card}00 100%)` },
}));
