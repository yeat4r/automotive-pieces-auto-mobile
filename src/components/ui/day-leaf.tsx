import { View } from 'react-native';

import { familyFor } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { HELD } from '@/lib/text-size';
import { Text } from './text';

/**
 * The day an order should arrive, as a page of a calendar: the same as on
 * the home-screen widget (src/widgets). Decorative, because the line beside
 * it says the day in words.
 */
export function DayLeaf({ top, day, foot }: { top: string; day: string; foot: string }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  if (!day) return null;
  const small = [styles.small, { fontFamily: familyFor('bodySemi', rtl) }];
  // Several days ("8–10") have no weekday, and want the width.
  const several = !top;
  return (
    <View style={[styles.leaf, several && styles.wide]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="day-leaf">
      {top ? <Text maxFontSizeMultiplier={HELD} style={small}>{top}</Text> : null}
      <Text maxFontSizeMultiplier={HELD} style={[styles.day, several && styles.days, { fontFamily: familyFor('headingStrong', false) }]} numberOfLines={1}>
        {day}
      </Text>
      <Text maxFontSizeMultiplier={HELD} style={small}>{foot}</Text>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  leaf: { minWidth: 60, minHeight: 64, paddingHorizontal: 8, borderRadius: 16, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  wide: { minWidth: 78 },
  small: { fontSize: 12, lineHeight: 15, color: C.textMuted },
  day: { fontSize: 24, lineHeight: 28, color: C.text },
  days: { fontSize: 20, lineHeight: 26 },
}));
