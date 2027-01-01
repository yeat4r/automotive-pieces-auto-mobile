import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Brand, Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { feel } from '@/lib/haptics';
import { KEY_DOWN, Spring, timed } from '@/lib/motion';

export type KeyTone = 'gold' | 'grey' | 'red' | 'green';

/** How far a key goes down: what is seen of its side at rest. */
export const KEY_DEPTH = 4;

/** Each tone's face, the same with a finger on it, and its side. */
const TONES: Record<Exclude<KeyTone, 'green'>, [ThemeColor, ThemeColor, ThemeColor]> = {
  gold: ['accent', 'accentPressed', 'accentEdge'],
  grey: ['button', 'buttonPressed', 'buttonEdge'],
  red: ['dangerFill', 'dangerPressed', 'dangerEdge'],
};

/**
 * What one presses, as a key: a face standing on its own darker side. The
 * finger pushes it down onto it, the phone answers with the softest of its
 * taps, and let go it comes back up.
 *
 * It says two things before it is touched that a flat colour does not: this
 * is a button, and whether it can be pressed. One that cannot is already
 * down, and grey; when the page has what it needs it comes up in its colour,
 * and that is what the eye goes to. One that has been pressed and waits for
 * the shop stays down until the answer.
 *
 * Only the face moves, and by a transform: the key keeps its size whatever
 * it does, so nothing beside it ever does either. With reduced motion it is
 * up or down, and nothing in between.
 *
 * `style` is for where it stands, `face` for its shape and what is in it.
 */
export function Key({
  tone = 'gold',
  depth = KEY_DEPTH,
  radius = Radius.card,
  off = false,
  held = false,
  deaf = false,
  silent = false,
  style,
  face,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, 'style' | 'children' | 'disabled'> & {
  tone?: KeyTone;
  depth?: number;
  radius?: number;
  /** Nothing to press yet: down, and grey. */
  off?: boolean;
  /** Pressed, and the shop is being asked: it stays down, in its colour, until there is an answer. */
  held?: boolean;
  /** Up, and not to be pressed just now: what is on it is being worked out again. */
  deaf?: boolean;
  /** What it does has a touch of its own. */
  silent?: boolean;
  style?: StyleProp<ViewStyle>;
  face?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { C } = useTheme();
  const [up, under, side] = tone === 'green' ? [Brand.green700, Brand.green800, '#0e4a26'] : TONES[tone].map((name) => C[name]);
  const idle = C.button;
  const down = useSharedValue(held ? 1 : 0);
  const lit = useSharedValue(off ? 0 : 1);
  useEffect(() => {
    lit.set(withSpring(off ? 0 : 1, off ? Spring.smooth : Spring.key));
  }, [off, lit]);
  // A finger that leaves it after the answer was asked for does not bring it back up.
  const kept = useRef(held);
  useEffect(() => {
    if (kept.current === held) return;
    kept.current = held;
    down.set(held ? withTiming(1, timed(KEY_DOWN)) : withSpring(0, Spring.key));
  }, [held, down]);

  const pressed = useAnimatedStyle(() => {
    // All of its colour before it has settled: it bounces, its colour does not.
    const on = Math.min(1, Math.max(0, lit.get() * 1.25));
    return {
      backgroundColor: interpolateColor(on, [0, 1], [idle, interpolateColor(Math.min(1, Math.max(0, down.get())), [0, 1], [up, under])]),
      transform: [{ translateY: (down.get() + (1 - lit.get()) * (1 - down.get())) * depth }],
    };
  });
  const edge = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, lit.get() * 1.5)) }));

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      disabled={off || held || deaf}
      onPressIn={(e) => {
        down.set(withTiming(1, timed(KEY_DOWN)));
        if (!silent) feel.key();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!kept.current) down.set(withSpring(0, Spring.key));
        onPressOut?.(e);
      }}
      style={style}
    >
      <Animated.View style={[styles.side, { top: depth, borderRadius: radius, backgroundColor: side }, edge]} />
      <Animated.View style={[styles.face, { marginBottom: depth, borderRadius: radius }, face, pressed]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  side: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // It fills a key made taller than what is on it.
  face: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
});
