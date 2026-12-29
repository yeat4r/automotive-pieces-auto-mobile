import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { IconSize, Radius, Spacing, Tap } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { HELD, useTextScale } from '@/lib/text-size';
import { Glass } from './glass';
import { Text } from './text';

/**
 * The search box where a customer starts — on the home hero and at the top
 * of the catalogue.
 *
 * It looks like a field and it is a button: tapping it opens the search
 * screen with a real input already focused and the keyboard up. A live
 * input here would have to share the home screen with the keyboard, and on
 * a 320pt phone the keyboard would cover everything the customer typed for.
 *
 * A capsule of liquid glass (components/ui/glass), as the tab bar is:
 * `tone="brand"` the bright one over the navy hero, `tone="light"` the frost
 * on a white screen. On iOS 26 the glass itself answers the finger.
 */
/** The same, small, for the bar a page docks at the top once its own has scrolled away (ui/dock). */
export function SearchDocked() {
  const { C } = useTheme();
  const short = useTextScale() > 1.08;
  const { t, rtl } = useI18n();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel={t('search.placeholder')}
      onPress={() => router.push('/recherche')}
      style={({ pressed }) => [styles.docked, { flexDirection: rtl ? 'row-reverse' : 'row', backgroundColor: pressed ? C.surfacePressed : C.surface }]}
      testID="search-docked"
    >
      <Feather name="search" size={IconSize.medium} color={C.text} />
      <Text variant="body" tone={C.textMuted} maxFontSizeMultiplier={HELD} numberOfLines={1} style={styles.label}>
        {t(short ? 'search.fieldHint' : 'search.placeholder')}
      </Text>
    </Pressable>
  );
}

export function SearchLauncher({ tone = 'light' }: { tone?: 'brand' | 'light' }) {
  const { C } = useTheme();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const brand = tone === 'brand';
  // Fewer words, once a larger text setting would cut them.
  const short = useTextScale() > 1.08;

  return (
    <Glass tone={brand ? 'bright' : 'light'} interactive style={styles.glass}>
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t('search.placeholder')}
        onPress={() => router.push('/recherche')}
        style={({ pressed }) => [styles.box, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && { backgroundColor: C.glassPressed }]}
      >
        <Feather name="search" size={IconSize.medium} color={C.text} />
        <Text variant="body" tone={C.textMuted} grow={1.4} numberOfLines={1} style={styles.label}>
          {t(short ? 'search.fieldHint' : 'search.placeholder')}
        </Text>
      </Pressable>
    </Glass>
  );
}

const styles = StyleSheet.create({
  glass: { borderRadius: Radius.pill },
  box: {
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: Tap.primary + 4,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  docked: { flex: 1, alignItems: 'center', gap: Spacing.two, minHeight: Tap.min, paddingHorizontal: Spacing.three, borderRadius: Radius.pill },
  label: {
    flex: 1,
  },
});
