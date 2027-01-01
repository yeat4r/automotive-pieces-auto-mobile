import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from './text';

/** The question a page asks, large, and one line under it: in the place of the bar's title, on a page that has none. */
export function PageTitle({ title, under }: { title: string; under?: string | null }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <View style={styles.root}>
      <Text variant="hero" accessibilityRole="header" style={[styles.title, align]}>
        {title}
      </Text>
      {under ? <Text style={[styles.under, align]}>{under}</Text> : null}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { gap: Spacing.one },
  title: { fontSize: 26, lineHeight: 34, letterSpacing: -0.3 },
  under: { fontSize: 15, lineHeight: 22, color: C.textMuted },
}));
