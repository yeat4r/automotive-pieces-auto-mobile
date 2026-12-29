import { useCallback } from 'react';
import { Pressable, View } from 'react-native';

import { productsApi } from '@/api/catalogue';
import { familyFor, MaxContentWidth, Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { useRecentParts } from '@/store/recent-parts';
import { ProductTile } from './product-tile';
import { Rail } from './rail';
import { Text } from './text';

/**
 * "Vus récemment": the way back to a part looked at yesterday, where one
 * goes to find a part — the search before a word is typed, an empty basket.
 * Not on Accueil, which shows no part (the owner, September 28).
 *
 * The phone keeps which parts; the shop says today's price and stock, and one
 * it no longer sells is not there. Under two there is nothing to go back to.
 */
export function RecentParts() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((s) => s.active?.engineId);
  const ids = useRecentParts((s) => s.ids);
  const clear = useRecentParts((s) => s.clear);
  const asked = ids.length > 1 ? ids.join(',') : '';
  const load = useCallback(
    async (signal: AbortSignal) => (asked ? (await productsApi.byIds(asked.split(','), engineId, signal)).products : []),
    [asked, engineId],
  );
  const parts = useResource(load);
  const order = asked.split(',');
  const shown = parts.status === 'loaded' ? [...parts.data].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) : [];
  if (shown.length < 2) return null;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  return (
    <View testID="recent-parts">
      <View style={[styles.head, row]}>
        <Text style={[styles.title, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('home.recent')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('home.recentClear')} onPress={clear} hitSlop={12} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Text variant="hint" tone={C.textMuted}>
            {t('home.recentClearShort')}
          </Text>
        </Pressable>
      </View>
      <Rail keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.rail, row]}>
        {shown.map((p) => (
          <View key={p.id} style={styles.tile}>
            <ProductTile product={p} />
          </View>
        ))}
      </Rail>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  head: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  title: { flex: 1, fontSize: 20, lineHeight: 26, color: C.text },
  rail: { gap: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three },
  tile: { width: 172 },
}));
