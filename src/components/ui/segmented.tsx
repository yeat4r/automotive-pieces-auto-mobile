import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { familyFor, Radius, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { Text } from './text';

const Words = Animated.createAnimatedComponent(Text);

/**
 * Two or three ways of doing the same thing, side by side in one track, the
 * chosen one on a card that goes to it. The card leaves with its near end
 * first and its far end catches up, so it stretches over the gap and closes
 * again on the other side; the words light as it reaches them and go quiet as
 * it leaves, rather than all at once under the finger.
 */
export function Segmented<K extends string>({ options, value, onChange, answers = false, testID }: { options: { key: K; label: string }[]; value: K; onChange: (key: K) => void; /** They are answers to a question, not parts of a page. */ answers?: boolean; /** Each option's is this and its key. */ testID?: string }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const [width, setWidth] = useState(0);
  const at = Math.max(0, options.findIndex((o) => o.key === value));
  const slot = (width - PAD * 2) / options.length;
  const place = rtl ? options.length - 1 - at : at;
  // The end that leads, and the one that follows.
  const lead = useSharedValue(place);
  const tail = useSharedValue(place);
  const held = useSharedValue(0);
  useEffect(() => {
    lead.set(withSpring(place, Spring.snappy));
    tail.set(withSpring(place, Spring.smooth));
  }, [place, lead, tail]);
  // Two of the same card, one over the other: together they are one that is longer on the way. Nothing is laid out again, and its ends stay round.
  const first = useAnimatedStyle(() => ({ transform: [{ translateX: lead.get() * slot }, { scale: 1 - held.get() * 0.045 }] }));
  const second = useAnimatedStyle(() => ({ transform: [{ translateX: tail.get() * slot }, { scale: 1 - held.get() * 0.045 }] }));
  return (
    <View accessibilityRole={answers ? 'radiogroup' : 'tablist'} style={[styles.track, { flexDirection: rtl ? 'row-reverse' : 'row' }]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width ? (
        <>
          <Animated.View pointerEvents="none" style={[styles.thumb, styles.lifted, { width: slot }, first]} />
          <Animated.View pointerEvents="none" style={[styles.thumb, { width: slot }, second]} />
        </>
      ) : null}
      {options.map((o, i) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            testID={testID ? `${testID}-${o.key}` : undefined}
            accessibilityRole={answers ? 'radio' : 'tab'}
            accessibilityState={answers ? { checked: on } : { selected: on }}
            {...(answers ? { 'aria-checked': on } : { 'aria-selected': on })}
            onPressIn={on ? () => held.set(withSpring(1, Spring.press)) : undefined}
            onPressOut={on ? () => held.set(withSpring(0, Spring.key)) : undefined}
            onPress={() => {
              if (on) return;
              feel.tick();
              onChange(o.key);
            }}
            style={({ pressed }) => [styles.item, pressed && !on && styles.pressed]}
          >
            <Word label={o.label} on={on} place={rtl ? options.length - 1 - i : i} at={lead} rtl={rtl} />
          </Pressable>
        );
      })}
    </View>
  );
}

function Word({ label, on, place, at, rtl }: { label: string; on: boolean; place: number; at: SharedValue<number>; rtl: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const lit = useAnimatedStyle(() => ({ color: interpolateColor(Math.min(1, Math.abs(at.get() - place)), [0, 1], [C.text, C.textMuted]) }));
  return (
    <Words grow={1.35} style={[styles.words, { fontFamily: familyFor(on ? 'bodySemi' : 'bodyMedium', rtl) }, lit]} numberOfLines={1}>
      {label}
    </Words>
  );
}

const PAD = 4;

const useStyles = themed(({ C, dark, shadow }) => ({
  track: { padding: PAD, borderRadius: Radius.pill, backgroundColor: dark ? C.card : C.surfacePressed },
  thumb: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: Radius.pill, backgroundColor: C.raised },
  lifted: dark ? {} : shadow(2, 6, 0.1),
  item: { flex: 1, minHeight: Tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  pressed: { opacity: 0.5 },
  words: { fontSize: 15, lineHeight: 20 },
}));
