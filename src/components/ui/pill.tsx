import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { Skeleton } from './skeleton';
import { Text } from './text';

const Words = Animated.createAnimatedComponent(Text);

type Props = {
  label: string;
  /** How many there are behind it. */
  count?: number;
  icon?: React.ComponentProps<typeof Feather>['name'];
  /** The icon's colour while the pill is not chosen. */
  tone?: string;
  /** A 28 disc in place of the icon. */
  picture?: ReactNode;
  /** Drawn at its start in place of the icon, in the colour of the words. */
  glyph?: (ink: string) => ReactNode;
  /** At its end: what it opens. */
  end?: React.ComponentProps<typeof Feather>['name'];
  /** Pressing it takes it off: a cross at its end. */
  off?: boolean;
  /** Where it stands, when it can be chosen. */
  selected?: boolean;
  /**
   * What it is to a screen reader. `filter`: one of a page's filters. `answer`:
   * an answer to a question, one of which always is. Left out, a switch when
   * it can be chosen and a button otherwise.
   */
  as?: 'button' | 'switch' | 'filter' | 'answer';
  /** What it is made of: paper on the page, a quiet grey on paper. */
  ground?: 'card' | 'surface';
  /** Its colours on a page that is not of the hour (the welcome, always black). */
  look?: { ground: string; chosen: string; words: string; onChosen: string };
  /** The words are Arabic, or are not, whatever the app is in: the name of a language. */
  arabic?: boolean;
  hint?: string;
  /** What a screen reader says, when it is more than the label. */
  spoken?: string;
  onPress: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * One choice in a row of them: a word searched before, a family with its
 * picture, "Compatibles", petrol or diesel, "Maison" or "Travail". What it
 * opens on is drawn at its start, in a disc or as an icon; what it does
 * besides opening — comes off, switches on — at its end or by its black
 * ground.
 *
 * It gives under the finger, turns to ink and pops when it is the one; the
 * one it takes over from goes back to paper as it does. There were five of
 * these, three of which changed colour like a lamp.
 */
export function Pill({ label, count, icon, tone, picture, glyph, end, off, selected, as = selected === undefined ? 'button' : 'switch', ground = 'card', look, arabic, hint, spoken, onPress, onLongPress, style, testID }: Props) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const chosen = Boolean(selected || off);
  const full = useSharedValue(chosen ? 1 : 0);
  const size = useSharedValue(1);
  const was = useRef(chosen);
  useEffect(() => {
    if (was.current === chosen) return;
    was.current = chosen;
    full.set(withSpring(chosen ? 1 : 0, Spring.snappy));
    if (chosen) size.set(withSequence(withSpring(1.06, Spring.press), withSpring(1, Spring.key)));
  }, [chosen, full, size]);
  const dress = look ?? { ground: C[ground], chosen: C.ink, words: C.text, onChosen: C.onInk };
  const ink = chosen ? dress.onChosen : dress.words;
  const body = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(full.get(), [0, 1], [dress.ground, dress.chosen]), transform: [{ scale: size.get() }] }));
  const words = useAnimatedStyle(() => ({ color: interpolateColor(full.get(), [0, 1], [dress.words, dress.onChosen]) }));
  const state = as === 'button' ? null : as === 'filter' ? { accessibilityState: { selected: chosen } } : { accessibilityState: { checked: chosen }, 'aria-checked': chosen };
  return (
    <Pressable
      accessibilityRole={as === 'answer' ? 'radio' : as === 'switch' ? 'switch' : 'button'}
      {...state}
      accessibilityLabel={spoken ?? (count === undefined ? label : `${label}, ${count}`)}
      accessibilityHint={hint}
      onPressIn={() => size.set(withSpring(0.94, Spring.press))}
      onPressOut={() => size.set(withSpring(1, Spring.key))}
      onPress={() => {
        if (as !== 'button' && !(as === 'answer' && chosen)) feel.tick();
        onPress();
      }}
      onLongPress={onLongPress}
      style={style}
      testID={testID}
    >
      <Animated.View style={[styles.pill, !look && ground === 'card' && styles.lifted, { flexDirection: rtl ? 'row-reverse' : 'row' }, picture ? (rtl ? styles.pictureRight : styles.pictureLeft) : null, body]}>
        {picture ? <View style={styles.disc}>{picture}</View> : glyph ? glyph(ink) : icon ? <Feather name={icon} size={16} color={chosen ? ink : (tone ?? C.textMuted)} /> : null}
        <Words style={[styles.label, { fontFamily: familyFor('bodySemi', arabic ?? rtl) }, words]} numberOfLines={1}>
          {label}
        </Words>
        {count === undefined ? null : <Text style={[styles.label, { fontFamily: familyFor('bodyMedium', rtl), color: chosen ? ink : C.textMuted }]}>{count}</Text>}
        {off || end ? <Feather name={off ? 'x' : end!} size={16} color={off || chosen ? ink : C.textMuted} /> : null}
      </Animated.View>
    </Pressable>
  );
}

/** One that is still to come, its words `words` wide: for a row that keeps its place (ui/skeleton `Ghost`). */
export function PillGhost({ words }: { words: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.pill, styles.lifted, { backgroundColor: C.card }]}>
      <Skeleton style={{ width: words, height: 12, borderRadius: 6 }} />
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  pill: { alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: Tap.min, paddingHorizontal: Spacing.three, borderRadius: Radius.pill },
  lifted: Elevation.resting,
  // The disc sits as far from the pill's end as from its top.
  pictureLeft: { paddingLeft: 7 },
  pictureRight: { paddingRight: 7 },
  disc: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { fontSize: 14, lineHeight: 19 },
}));
