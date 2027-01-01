import { useEffect, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { themed, useTheme } from '@/hooks/use-theme';
import { Ease, Spring, timed } from '@/lib/motion';
import { DrawnTick } from './drawn-tick';

/**
 * Chosen, or not: a ring, and the disc that fills it with the tick written on
 * it. One for an answer among several and for a box to tick, on every page:
 * there used to be seven of them, a dot here, a square there, a green glyph
 * that came from nowhere. What the row is, one answer or a box, is said by
 * its own role; this is a drawing and says nothing to a screen reader.
 *
 * Chosen, the disc lands and the tick is written a moment after; taken back,
 * both are gone at once. Already chosen when the page opens, it is simply
 * there.
 *
 * `bare`: no ring where it is not chosen. For a long list (the twenty-four
 * governorates), where a column of empty rings would be louder than the names.
 */
export function Mark({ on, size = 24, bare = false, style }: { on: boolean; size?: number; bare?: boolean; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { full, written } = useMarked(on);
  const disc = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, full.get() * 3)), transform: [{ scale: Math.max(0, full.get()) }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[round, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bare ? null : <View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: size / 2 }]} />}
      <Animated.View style={[StyleSheet.absoluteFill, styles.disc, { borderRadius: size / 2 }, disc]}>
        <DrawnTick size={Math.round(size * 0.84)} color={C.onInk} weight={3} done={written} />
      </Animated.View>
    </View>
  );
}

/** The two movements of it, for a choice that has a drawing of its own (compte/apparence): the disc, and the tick a moment after. */
export function useMarked(on: boolean) {
  const full = useSharedValue(on ? 1 : 0);
  const written = useSharedValue(on ? 1 : 0);
  const was = useRef(on);
  useEffect(() => {
    if (was.current === on) return;
    was.current = on;
    full.set(withSpring(on ? 1 : 0, on ? Spring.bouncy : Spring.leave));
    written.set(on ? withDelay(WRITES_AFTER, withTiming(1, timed(WRITES, Ease.inOut))) : withTiming(0, timed(ERASED)));
  }, [on, full, written]);
  return { full, written };
}

const WRITES_AFTER = 60;
const WRITES = 220;
const ERASED = 110;

const useStyles = themed(({ C }) => ({
  ring: { borderWidth: 2, borderColor: C.switchOff },
  disc: { backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
}));
