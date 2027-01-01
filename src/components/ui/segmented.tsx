import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { familyFor, Radius, Tap } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { Text } from './text';

/**
 * Two or three ways of doing the same thing, side by side in one track, the
 * chosen one on a card that slides to it — the system's segmented control.
 */
export function Segmented<K extends string>({ options, value, onChange, answers = false, testID }: { options: { key: K; label: string }[]; value: K; onChange: (key: K) => void; /** They are answers to a question, not parts of a page. */ answers?: boolean; /** Each option's is this and its key. */ testID?: string }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const [width, setWidth] = useState(0);
  const at = Math.max(0, options.findIndex((o) => o.key === value));
  const slot = (width - PAD * 2) / options.length;
  const place = rtl ? options.length - 1 - at : at;
  const x = useSharedValue(place);
  useEffect(() => {
    x.set(withSpring(place, Spring.snappy));
  }, [place, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * slot }] }));
  return (
    <View accessibilityRole={answers ? 'radiogroup' : 'tablist'} style={[styles.track, { flexDirection: rtl ? 'row-reverse' : 'row' }]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width ? <Animated.View pointerEvents="none" style={[styles.thumb, { width: slot }, thumb]} /> : null}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            testID={testID ? `${testID}-${o.key}` : undefined}
            accessibilityRole={answers ? 'radio' : 'tab'}
            accessibilityState={answers ? { checked: on } : { selected: on }}
            {...(answers ? { 'aria-checked': on } : { 'aria-selected': on })}
            onPress={() => {
              if (on) return;
              feel.tick();
              onChange(o.key);
            }}
            style={({ pressed }) => [styles.item, pressed && !on && styles.pressed]}
          >
            <Text grow={1.35} style={[styles.words, on && styles.wordsOn, { fontFamily: familyFor(on ? 'bodySemi' : 'bodyMedium', rtl) }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const PAD = 4;

const useStyles = themed(({ C, dark, shadow }) => ({
  track: { padding: PAD, borderRadius: Radius.pill, backgroundColor: dark ? C.card : C.surfacePressed },
  thumb: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: Radius.pill, backgroundColor: C.raised, ...(dark ? {} : shadow(2, 6, 0.1)) },
  item: { flex: 1, minHeight: Tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  pressed: { opacity: 0.5 },
  words: { fontSize: 15, lineHeight: 20, color: C.textMuted },
  wordsOn: { color: C.text },
}));
