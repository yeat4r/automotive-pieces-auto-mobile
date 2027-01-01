import { View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { familyFor } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { Spring } from '@/lib/motion';
import { HELD } from '@/lib/text-size';
import { Text } from './text';

/** Six wheels: a car that has done a million kilometres starts again, as its own counter does. */
export const WHEELS = 6;
export const MOST_KM = 10 ** WHEELS - 1;
const TALL = 62;
const WIDE = 44;
const DIGITS = Array.from({ length: 11 }, (_, i) => String(i % 10));

/**
 * The counter on the dashboard, its wheels turning to the figure: what the
 * customer is reading it from, and so what they are asked to match (Open UI
 * 1482507439, 1632817038). A wheel that is still at nought before the first
 * figure is dim.
 *
 * Drawn only: the field over it has the words for a screen reader.
 */
export function Odometer({ km }: { km: SharedValue<number> }) {
  const styles = useStyles();
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: WHEELS }, (_, i) => (
        <Wheel key={i} km={km} unit={10 ** (WHEELS - 1 - i)} gap={i === WHEELS / 2} />
      ))}
    </View>
  );
}

function Wheel({ km, unit, gap }: { km: SharedValue<number>; unit: number; gap: boolean }) {
  const styles = useStyles();
  // Each goes to its own figure, so that all of them stand straight when they stop.
  const at = useDerivedValue(() => withSpring(Math.floor(Math.max(0, km.get()) / unit), Spring.snappy));
  const turned = useAnimatedStyle(() => ({
    opacity: unit > 1 && km.get() < unit ? 0.34 : 1,
    transform: [{ translateY: -(((at.get() % 10) + 10) % 10) * TALL }],
  }));
  return (
    <View style={[styles.window, gap && styles.gap]}>
      <Animated.View style={turned}>
        {DIGITS.map((d, i) => (
          <View key={i} style={styles.cell}>
            <Text maxFontSizeMultiplier={HELD} style={[styles.figure, { fontFamily: familyFor('headingStrong', false) }]}>
              {d}
            </Text>
          </View>
        ))}
      </Animated.View>
      {/* A wheel is round: its top and its foot are in the shade. */}
      <View style={styles.curve} />
    </View>
  );
}

const useStyles = themed(({ C, dark }) => ({
  // Left to right in Arabic too, as on the dashboard.
  row: { flexDirection: 'row', gap: 4 },
  window: { width: WIDE, height: TALL, borderRadius: 11, overflow: 'hidden', backgroundColor: dark ? C.raised : '#111113' },
  gap: { marginLeft: 8 },
  cell: { height: TALL, alignItems: 'center', justifyContent: 'center' },
  figure: { fontSize: 34, lineHeight: 42, color: '#ffffff', fontVariant: ['tabular-nums'] },
  curve: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.5) 100%)' },
}));
