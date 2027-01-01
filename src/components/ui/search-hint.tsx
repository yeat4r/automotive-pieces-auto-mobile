import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { catalogueApi } from '@/api/catalogue';
import { useResource } from '@/hooks/use-resource';
import { useI18n } from '@/i18n/provider';
import { Ease, timed } from '@/lib/motion';
import { useTextScale } from '@/lib/text-size';
import { Text } from './text';

/** What the box says first, and how long each of the others is there. */
const FIRST = 3600;
const EACH = 2600;
const TURN = 380;
const SHOWN = 6;

/**
 * What a search box says while nobody is typing in it: what can be looked
 * for, then, one after the other, things the shop has — a kind of part from
 * each of its best filled families, by the names it gives them. An empty box
 * with one grey sentence teaches nothing; "Filtre à huile" says how to ask.
 *
 * It stands still with Reduce Motion, with a larger text setting, and on a
 * page nobody is looking at. A screen reader has the box's own label.
 */
export function SearchHint({ rest, style, grow }: { /** The sentence it starts with and comes back to. */ rest: string; style?: StyleProp<TextStyle>; grow?: number }) {
  const { t } = useI18n();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const scale = useTextScale();
  const still = reduced || scale > 1.08;
  const load = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(load);
  const kinds =
    still || families.status !== 'loaded'
      ? []
      : [...families.data]
          .sort((a, b) => b.productCount - a.productCount)
          .flatMap((f) => (f.subcategories[0] ? [f.subcategories[0].name] : []))
          // Short enough to be read whole in the box on a small phone.
          .filter((name) => name.length <= 24)
          .slice(0, SHOWN);
  const lines = [rest, ...kinds.map((kind) => t('search.tryKind', { kind }))];
  const [at, setAt] = useState(0);
  const now = at % lines.length;
  const turn = useSharedValue(1);
  useEffect(() => {
    if (lines.length < 2 || !focused) return;
    const timer = setTimeout(() => {
      turn.set(0);
      turn.set(withTiming(1, timed(TURN, Ease.settle)));
      setAt((n) => n + 1);
    }, now === 0 ? FIRST : EACH);
    return () => clearTimeout(timer);
  }, [now, lines.length, focused, turn]);
  const before = at === 0 ? null : lines[(at - 1) % lines.length];
  return (
    <View style={styles.window} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Line by={turn} coming>
        <Text variant="body" grow={grow} numberOfLines={1} style={style}>
          {lines[now]}
        </Text>
      </Line>
      {before && lines.length > 1 ? (
        <Line by={turn} over>
          <Text variant="body" grow={grow} numberOfLines={1} style={style}>
            {before}
          </Text>
        </Line>
      ) : null}
    </View>
  );
}

function Line({ by, coming = false, over = false, children }: { by: SharedValue<number>; coming?: boolean; over?: boolean; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => {
    const p = by.get();
    return coming ? { opacity: p, transform: [{ translateY: (1 - p) * 14 }] } : { opacity: 1 - Math.min(1, p * 1.8), transform: [{ translateY: -p * 14 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[over && StyleSheet.absoluteFill, over && styles.over, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: { flex: 1, minWidth: 0, overflow: 'hidden', justifyContent: 'center' },
  over: { justifyContent: 'center' },
});
