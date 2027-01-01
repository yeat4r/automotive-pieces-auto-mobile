import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing, Tap, ZIndex } from '@/constants/theme';
import { Spring } from '@/lib/motion';
import { Veil } from './veil';

/** What the dock takes from the top of the screen, under the clock. */
export const DOCK = Tap.min + Spacing.two * 2;

/**
 * A bar that comes down over a page once the thing it stands for has scrolled
 * away — the search box, first of all: a customer deep in a list is one tap
 * from typing, not a long flick back to the top.
 *
 * It is not there at all until then, for the eye, the finger or a screen
 * reader: the page never holds the same control twice. `at` is how far the
 * page has to move; `onDocked` tells the screen, which may have a clock to
 * recolour.
 */
export function Dock({ y, at, onDocked, children }: { y: SharedValue<number>; at: number; onDocked?: (docked: boolean) => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(false);
  const down = useSharedValue(0);

  const settle = (docked: boolean) => {
    onDocked?.(docked);
    if (docked) setMounted(true);
  };
  const gone = () => setMounted(false);

  useAnimatedReaction(
    () => y.get() > at,
    (now, before) => {
      if (now === before || (before === null && !now)) return;
      runOnJS(settle)(now);
      down.set(
        withSpring(now ? 1 : 0, now ? Spring.smooth : Spring.leave, (done) => {
          if (done && !now) runOnJS(gone)();
        }),
      );
    },
  );

  // Down from the edge, and whole all the way: faded in where it stands, its words lay over the page's for a third of a second, and its glass is no glass until it is opaque.
  const tall = insets.top + DOCK;
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: (down.get() - 1) * tall }] }));
  if (!mounted) return null;
  return (
    <Animated.View style={[styles.dock, { paddingTop: insets.top + Spacing.two }, drop]} testID="dock">
      <Veil />
      <View style={styles.row}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: ZIndex.header, paddingBottom: Spacing.two },
  row: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, minHeight: Tap.min },
});
