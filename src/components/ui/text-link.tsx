import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { familyFor, Spacing, Tap } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from './text';

/** The quiet other thing one could do, in words: no box round it, and a finger's height all the same. */
export function TextLink({ label, onPress, disabled = false, style, testID }: { label: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed, style]} testID={testID}>
      <Text style={[styles.words, { fontFamily: familyFor('bodySemi', rtl) }, disabled && styles.off]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = themed(({ C }) => ({
  link: { minHeight: Tap.min, justifyContent: 'center', paddingHorizontal: Spacing.two },
  pressed: { opacity: 0.55 },
  words: { fontSize: 15, lineHeight: 21, color: C.text, textAlign: 'center' },
  off: { color: C.textMuted },
}));
