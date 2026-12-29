import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { familyFor, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { landing, rubber, Spring } from '@/lib/motion';
import { Text } from './text';

/** How far a row stands open, and the share of itself past which letting go is enough. */
const OPEN = 92;
const PAST = 0.52;
/** Between the row and what comes in beside it. */
const GAP = 8;

/** One row stands open at a time; the page moving closes it. */
let closeOpen: (() => void) | null = null;
export const closeSwiped = () => closeOpen?.();

/**
 * A row pushed aside to take it out of the list, as in Mail: a little, and
 * the red button beside it can be pressed; past half way, letting go does it,
 * and a tick under the finger says when. It follows the hand and goes on at
 * its speed (lib/motion). In Arabic it is pushed the other way.
 *
 * It is a short cut and never the only way: whoever does not know it, or
 * cannot do it, has the bin in the row itself. The caller closes the list up
 * (`onAction`), and says it can be undone: it can be done by accident.
 *
 * The list must stand in a GestureHandlerRootView.
 */
export function SwipeRow({ label, onAction, children }: { label: string; onAction: () => void; children: ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const [open, setOpen] = useState(false);
  // The button is there from the first push on: until then there is nothing beside the row.
  const [pushed, setPushed] = useState(false);
  // How far it is pushed, towards the button: the same number whichever way that is.
  const aside = useSharedValue(0);
  const from = useSharedValue(0);
  const wide = useSharedValue(0);
  const past = useSharedValue(false);
  const way = rtl ? 1 : -1;

  const close = useCallback(() => {
    aside.set(withSpring(0, Spring.smooth));
    setOpen(false);
  }, [aside]);
  useEffect(
    () => () => {
      if (closeOpen === close) closeOpen = null;
    },
    [close],
  );
  const taken = useCallback(() => {
    setPushed(true);
    if (closeOpen !== close) closeOpen?.();
    closeOpen = close;
  }, [close]);
  // It leaves as the list closes up behind it, one movement and not two.
  const go = (velocity = 0) => {
    'worklet';
    aside.set(withSpring(wide.get() + GAP * 2, { ...Spring.leave, velocity }));
    runOnJS(onAction)();
  };

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-10, 10],
    onActivate: () => {
      from.set(aside.get());
      past.set(false);
      runOnJS(taken)();
    },
    onUpdate: (e) => {
      const at = from.get() + e.translationX * way;
      aside.set(at < 0 ? -rubber(-at, 40) : at);
      const now = at > wide.get() * PAST;
      if (now !== past.get()) {
        past.set(now);
        runOnJS(feel.tick)();
      }
    },
    onDeactivate: (e) => {
      const speed = e.velocityX * way;
      const at = landing(aside.get(), speed);
      if (past.get() || at > wide.get() * 0.9) return go(speed);
      const stays = at > OPEN / 2;
      aside.set(withSpring(stays ? OPEN : 0, { ...Spring.smooth, velocity: speed }));
      runOnJS(setOpen)(stays);
    },
  });

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: aside.get() * way }] }));
  const beside = useAnimatedStyle(() => ({ width: Math.max(0, aside.get() - GAP), opacity: Math.min(1, Math.max(0, aside.get() - GAP) / 28) }));
  const mark = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(past.get() ? 1.18 : 1, Spring.snappy) }] }));

  return (
    <View onLayout={(e) => wide.set(e.nativeEvent.layout.width)}>
      {pushed ? (
        <Animated.View style={[styles.action, rtl ? { left: 0 } : { right: 0 }, beside]}>
          <Pressable accessibilityRole="button" accessibilityLabel={label} aria-hidden={!open} disabled={!open} onPress={() => go()} style={styles.press} testID="swipe-action">
            <Animated.View style={[styles.mark, mark]}>
              <Feather name="trash-2" size={20} color={C.textInverse} />
              <Text numberOfLines={1} style={[styles.word, { fontFamily: familyFor('bodySemi', rtl) }]}>
                {label}
              </Text>
            </Animated.View>
          </Pressable>
        </Animated.View>
      ) : null}
      {/* On the web the page still scrolls under a finger that goes up or down. */}
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={row}>
          {children}
          {/* Open, a press on the row closes it and does nothing else. */}
          {open ? <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} /> : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  action: { position: 'absolute', top: 0, bottom: 0, borderRadius: Radius.card, backgroundColor: C.dangerFill, overflow: 'hidden' },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // As wide as when it stands open, so that nothing in it moves as it grows.
  mark: { width: OPEN - GAP, alignItems: 'center', gap: 4, paddingHorizontal: Spacing.one },
  word: { fontSize: 13, lineHeight: 17, color: C.textInverse },
}));
