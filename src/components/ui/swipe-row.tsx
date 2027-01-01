import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';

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
const MARK = OPEN - GAP;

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
  // The button is as wide as the row from the start, and slides in from beyond
  // its window's edge: nothing is laid out again on the way.
  const beside = useAnimatedStyle(() => {
    const seen = Math.max(0, aside.get() - GAP);
    return { opacity: Math.min(1, seen / 28), transform: [{ translateX: -way * (wide.get() - seen) }] };
  });
  // What is on it stands in the middle of what is seen of it. The moment
  // letting go is enough it jumps to the row's side and stays with the finger.
  const enough = useDerivedValue(() => withSpring(past.get() ? 1 : 0, Spring.key));
  const mark = useAnimatedStyle(() => {
    const middle = (Math.max(0, aside.get() - GAP) - MARK) / 2;
    return { transform: [{ translateX: -way * middle * (1 - enough.get()) }, { scale: 1 + 0.16 * enough.get() }] };
  });

  return (
    <View onLayout={(e) => wide.set(e.nativeEvent.layout.width)}>
      {pushed ? (
        <View style={styles.window} pointerEvents="box-none">
          <Animated.View style={[styles.action, beside]}>
            <Pressable accessibilityRole="button" accessibilityLabel={label} aria-hidden={!open} disabled={!open} onPress={() => go()} style={[styles.press, rtl ? { right: 0 } : { left: 0 }]} testID="swipe-action">
              <Animated.View style={[styles.mark, mark]}>
                <Feather name="trash-2" size={20} color={C.textInverse} />
                <Text numberOfLines={1} style={[styles.word, { fontFamily: familyFor('bodySemi', rtl) }]}>
                  {label}
                </Text>
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>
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
  // What is beside the row is seen through it, so that it ends where the row did.
  window: { ...StyleSheet.absoluteFill, borderRadius: Radius.card, overflow: 'hidden' },
  action: { flex: 1, borderRadius: Radius.card, backgroundColor: C.dangerFill, overflow: 'hidden' },
  // As wide as what is seen of it when the row stands open.
  press: { position: 'absolute', top: 0, bottom: 0, width: MARK, alignItems: 'center', justifyContent: 'center' },
  mark: { width: MARK, alignItems: 'center', gap: 4, paddingHorizontal: Spacing.one },
  word: { fontSize: 13, lineHeight: 17, color: C.textInverse },
}));
