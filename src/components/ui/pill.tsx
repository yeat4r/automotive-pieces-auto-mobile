import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from './text';

/**
 * One choice in a row of them: a word searched before, a family with its
 * picture, "Compatibles". What it opens on is drawn at its start, in a disc
 * or as an icon; what it does besides opening — comes off, switches on — at
 * its end or by its black ground.
 */
export function Pill({
  label,
  count,
  icon,
  tone,
  picture,
  off,
  selected,
  hint,
  spoken,
  onPress,
  onLongPress,
  testID,
}: {
  label: string;
  /** How many there are behind it. */
  count?: number;
  icon?: React.ComponentProps<typeof Feather>['name'];
  /** The icon's colour while the pill is not chosen. */
  tone?: string;
  /** A 28 disc in place of the icon. */
  picture?: ReactNode;
  /** Pressing it takes it off: a cross at its end. */
  off?: boolean;
  /** A switch, and where it stands. Without it, a button. */
  selected?: boolean;
  hint?: string;
  /** What a screen reader says, when it is more than the label. */
  spoken?: string;
  onPress: () => void;
  onLongPress?: () => void;
  testID?: string;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const chosen = selected || off;
  const ink = chosen ? C.onInk : C.text;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'switch'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      aria-checked={selected}
      accessibilityLabel={spoken ?? (count === undefined ? label : `${label}, ${count}`)}
      accessibilityHint={hint}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.pill,
        { flexDirection: rtl ? 'row-reverse' : 'row' },
        picture ? (rtl ? styles.pictureRight : styles.pictureLeft) : null,
        chosen && styles.chosen,
        pressed && (chosen ? styles.chosenPressed : styles.pressed),
      ]}
      testID={testID}
    >
      {picture ? <View style={styles.disc}>{picture}</View> : icon ? <Feather name={icon} size={16} color={chosen ? C.onInk : (tone ?? C.textMuted)} /> : null}
      <Text style={[styles.label, { fontFamily: familyFor('bodySemi', rtl), color: ink }]} numberOfLines={1}>
        {label}
      </Text>
      {count === undefined ? null : (
        <Text style={[styles.label, { fontFamily: familyFor('bodyMedium', rtl), color: chosen ? C.onInk : C.textMuted }]}>{count}</Text>
      )}
      {off ? <Feather name="x" size={16} color={ink} /> : null}
    </Pressable>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  pill: { alignItems: 'center', gap: 7, minHeight: Tap.min, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, backgroundColor: C.card, ...Elevation.resting },
  // The disc sits as far from the pill's end as from its top.
  pictureLeft: { paddingLeft: 7 },
  pictureRight: { paddingRight: 7 },
  disc: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { fontSize: 14, lineHeight: 19, color: C.text },
  pressed: { backgroundColor: C.surfacePressed },
  chosen: { backgroundColor: C.ink },
  chosenPressed: { opacity: 0.85 },
}));
