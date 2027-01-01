import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing, Tap } from '@/constants/theme';
import { useOpenSearch } from '@/hooks/use-open-search';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { HELD, useTextScale } from '@/lib/text-size';
import { Glass } from './glass';
import { SearchHint } from './search-hint';
import { Text } from './text';

/**
 * The search box where a customer starts — on the home hero and at the top
 * of the catalogue.
 *
 * It looks like a field and it is a button: tapping it opens the search
 * screen with a real input already focused and the keyboard up, and the box
 * itself goes up to its place there (hooks/use-open-search). A live input
 * here would have to share the home screen with the keyboard, and on a 320pt
 * phone the keyboard would cover everything the customer typed for.
 *
 * While nobody touches it, it names what can be asked for (ui/search-hint).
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
  const { box, open } = useOpenSearch();
  return (
    <Pressable
      ref={box}
      accessibilityRole="search"
      accessibilityLabel={t('search.placeholder')}
      onPress={open}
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
  const { box, open } = useOpenSearch();
  const brand = tone === 'brand';
  // Fewer words, once a larger text setting would cut them.
  const short = useTextScale() > 1.08;

  return (
    <Glass tone={brand ? 'bright' : 'light'} interactive style={styles.glass}>
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t('search.placeholder')}
        onPress={open}
        style={({ pressed }) => [styles.box, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && { backgroundColor: C.glassPressed }]}
      >
        <View ref={box} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Feather name="search" size={IconSize.medium} color={C.text} />
        <SearchHint rest={t(short ? 'search.fieldHint' : 'search.placeholder')} grow={1.4} style={{ color: C.textMuted, textAlign: rtl ? 'right' : 'left' }} />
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
