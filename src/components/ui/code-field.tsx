import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { cancelAnimation, FadeIn, FadeOut, interpolateColor, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Border, familyFor, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Ease, Spring, timed } from '@/lib/motion';
import { HELD } from '@/lib/text-size';
import { Text } from './text';

export const CODE = 6;
/** What is being done with the code: typed, asked about, refused, accepted. */
export type CodeState = 'typing' | 'checking' | 'wrong' | 'right';

/** One box after the other, when they all have the same thing to say. */
const STEP = 45;
/** How long the refused figures are left to be seen, and the accepted ones. */
const SEEN = 900;
const ACCEPTED = 560;

/**
 * A code being typed, and what has been answered to it.
 *
 * One that is not the right one leaves the field at once, so that the next
 * can be typed without clearing it first: only its figures stay a moment in
 * the boxes, in red, to be seen refused.
 */
export function useCode() {
  const still = useReducedMotion();
  const [code, setCode] = useState('');
  const [state, setState] = useState<CodeState>('typing');
  const [refused, setRefused] = useState('');
  useEffect(() => {
    if (!refused) return;
    const id = setTimeout(() => setRefused(''), SEEN);
    return () => clearTimeout(id);
  }, [refused]);
  return {
    code,
    state,
    refused,
    type: (next: string) => {
      setCode(next);
      setRefused('');
      setState('typing');
    },
    checking: () => setState('checking'),
    /** The shop could not be asked: the code is still good, and stays. */
    kept: () => setState('typing'),
    wrong: (said: string) => {
      setRefused(said);
      setCode('');
      setState('wrong');
      feel.no();
    },
    /** Resolves once it has been seen. */
    right: () => {
      setRefused('');
      setState('right');
      feel.done();
      return new Promise<void>((seen) => setTimeout(seen, still ? 0 : ACCEPTED));
    },
  };
}
export type CodeEntry = ReturnType<typeof useCode>;

/**
 * The six figures of a code by SMS, each in its own place.
 *
 * One box with six figures in it says nothing about how many are left, nor
 * that the sixth is all it was waiting for. Here the next one blinks, each
 * lands in its place, they wait together while the shop is asked, shake
 * their head when it says no, and turn green one after the other when it
 * says yes (Toss, Swiggy and Tilt, in Open UI).
 *
 * Under them it is one field, over all six: the phone's own keyboard, its
 * offer to fill in the code it has just received, and its "Paste" are those
 * of any field, and a screen reader finds one field with its label. The
 * figures go from left to right in Arabic too, as they do in the message.
 */
export function CodeField({ label, entry, error, autoFocus = false, onFull, onSubmit, testID }: { label: string; entry: CodeEntry; error?: string | null; autoFocus?: boolean; /** The sixth figure is in. */ onFull?: (code: string) => void; onSubmit?: () => void; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const { code, state, refused } = entry;
  const busy = state === 'checking' || state === 'right';
  const shown = code || refused;

  // In a browser what is still arriving cannot be typed in yet: it is asked again once it is there.
  const field = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (!autoFocus || Platform.OS !== 'web') return;
    const id = setTimeout(() => field.current?.focus(), 80);
    return () => clearTimeout(id);
  }, [autoFocus]);

  const shake = useSharedValue(0);
  useEffect(() => {
    if (!refused || reduced) return;
    const step = (to: number) => withTiming(to, timed(58, Ease.inOut));
    shake.set(withSequence(step(-9), step(8), step(-7), step(5), step(-3), withSpring(0, Spring.snappy)));
  }, [refused, reduced, shake]);
  const head = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.row, head]}>
        {Array.from({ length: CODE }, (_, i) => (
          <Cell key={i} figure={shown[i] ?? ''} order={i} state={state} next={focused && !busy && !refused && i === code.length} still={reduced} />
        ))}
        <TextInput
          ref={field}
          value={code}
          onChangeText={(v) => {
            // While it is being asked about it does not change: the keyboard stays where it is, and says nothing.
            if (busy) return;
            const next = v.replace(/\D/g, '').slice(0, CODE);
            if (next === code) return;
            entry.type(next);
            if (next.length === CODE) onFull?.(next);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          autoFocus={autoFocus}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          caretHidden
          selectionColor="transparent"
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          style={styles.input}
          testID={testID}
        />
      </Animated.View>
      {error ? (
        <Text variant="hint" tone={C.danger} accessibilityLiveRegion="assertive" style={{ textAlign: rtl ? 'right' : 'left' }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function Cell({ figure, order, state, next, still }: { figure: string; order: number; state: CodeState; next: boolean; still: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const wave = useSharedValue(0);
  const yes = useSharedValue(0);
  const blink = useSharedValue(1);
  useEffect(() => {
    if (state !== 'checking' || still) return wave.set(withTiming(0, timed(160)));
    // Up and back one after the other, as something handed along; it starts only if the answer takes a moment.
    wave.set(withDelay(240 + order * 70, withRepeat(withSequence(withTiming(1, timed(220, Ease.inOut)), withTiming(0, timed(260, Ease.inOut)), withTiming(0, timed(340))), -1)));
    return () => cancelAnimation(wave);
  }, [state, order, still, wave]);
  useEffect(() => {
    yes.set(state === 'right' ? withDelay(still ? 0 : order * STEP, withSpring(1, Spring.snappy)) : 0);
  }, [state, order, still, yes]);
  useEffect(() => {
    if (!next || still) return blink.set(1);
    blink.set(withRepeat(withSequence(withTiming(1, timed(520)), withTiming(0, timed(120)), withTiming(0, timed(300)), withTiming(1, timed(120))), -1));
    return () => cancelAnimation(blink);
  }, [next, still, blink]);

  const edge = state === 'wrong' ? C.danger : next ? C.ink : C.border;
  const box = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, yes.get()));
    return {
      backgroundColor: interpolateColor(on, [0, 1], [C.card, C.successSurface]),
      borderColor: interpolateColor(on, [0, 1], [edge, C.success]),
      transform: [{ translateY: wave.get() * -5 }, { scale: 1 + Math.sin(on * Math.PI) * 0.07 }],
    };
  });
  const caret = useAnimatedStyle(() => ({ opacity: blink.get() }));
  return (
    <Animated.View style={[styles.cell, order === CODE / 2 && styles.half, box]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Once the figure that was there has gone. What comes in or goes out is not what moves by itself: on a phone the two would write over each other. */}
      {figure ? (
        <Animated.View exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)}>
          <Figure figure={figure} state={state} />
        </Animated.View>
      ) : next ? (
        <Animated.View entering={FadeIn.delay(140).duration(120).reduceMotion(ReduceMotion.System)}>
          <Animated.View style={[styles.caret, caret]} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** A figure, landing in its box. */
function Figure({ figure, state }: { figure: string; state: CodeState }) {
  const styles = useStyles();
  const { C } = useTheme();
  const here = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    // Another one in its place lands too, from nearer.
    here.set(first.current ? 0 : 0.5);
    first.current = false;
    here.set(withSpring(1, Spring.bouncy));
  }, [figure, here]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, here.get() * 1.5), transform: [{ translateY: (1 - here.get()) * 10 }, { scale: 0.7 + here.get() * 0.3 }] }));
  return (
    <Animated.View style={style}>
      <Text maxFontSizeMultiplier={HELD} style={[styles.figure, { fontFamily: familyFor('headingStrong', false) }, state === 'wrong' && { color: C.danger }, state === 'right' && { color: C.success }]}>
        {figure}
      </Text>
    </Animated.View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: 7 },
  cell: { flex: 1, height: 60, borderRadius: 16, borderWidth: Border.selected, alignItems: 'center', justifyContent: 'center' },
  // Three and three, as the message writes them.
  half: { marginLeft: 9 },
  figure: { fontSize: 26, lineHeight: 33, color: C.text, textAlign: 'center' },
  caret: { width: 2, height: 24, borderRadius: 1, backgroundColor: C.ink },
  // The field itself, over the six: there for the phone and for a finger, and not for the eye. Its letters are tiny, so that wherever it is touched is after the last of them.
  input: {
    ...StyleSheet.absoluteFill,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: Platform.OS === 'web' ? 16 : 2,
    textAlign: 'left',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', caretColor: 'transparent' } as object) : {}),
  },
}));
