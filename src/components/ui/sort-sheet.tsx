import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { PRODUCT_SORTS, type ProductSort } from '@/api/catalogue';
import { familyFor, IconSize, Spacing } from '@/constants/theme';
import { useSeen } from '@/hooks/use-seen';
import { themed } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { BottomSheet } from './bottom-sheet';
import { Mark } from './mark';
import { Pill } from './pill';
import { Text } from './text';

/** What each order is called, and — where the name alone does not say — why it is that order. */
const WHY: Partial<Record<ProductSort, DictKey>> = {
  relevance: 'catalog.sort.relevanceWhy',
  newest: 'catalog.sort.newestWhy',
  popular: 'catalog.sort.popularWhy',
};

export function sortLabel(sort: ProductSort): DictKey {
  return `catalog.sort.${sort}` as DictKey;
}

/**
 * The chip that opens the sort: it names the order the list is in now
 * ("Trier : Prix croissant"), so a customer never has to guess why the
 * cheapest part is last. It replaced a chip that cycled through three
 * orders on each tap, which nobody discovered past the first.
 */
export function SortChip({ sort, onPress }: { sort: ProductSort; onPress: () => void }) {
  const { t } = useI18n();
  const named = t('catalog.sortChip', { label: t(sortLabel(sort)) });
  const changed = sort !== 'relevance';
  return (
    <Pill
      as="button"
      label={changed ? named : t('catalog.sortDefault')}
      selected={changed}
      spoken={named}
      hint={t('catalog.sortTitle')}
      glyph={(ink) => <Feather name="bar-chart-2" size={IconSize.small} color={ink} style={SIDEWAYS} />}
      end="chevron-down"
      onPress={onPress}
    />
  );
}

const SIDEWAYS = { transform: [{ rotate: '90deg' }] };

/** The five orders the shop can give, as radio rows in a sheet. Choosing one closes it. */
export function SortSheet({
  visible,
  sort,
  onChoose,
  onClose,
}: {
  visible: boolean;
  sort: ProductSort;
  onChoose: (sort: ProductSort) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const seen = useSeen();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('catalog.sortTitle')}>
      <View accessibilityRole="radiogroup">
        {PRODUCT_SORTS.map((option, i) => {
          const on = option === sort;
          const why = WHY[option];
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => {
                feel.tick();
                if (!on) onChoose(option);
                seen(onClose);
              }}
              style={({ pressed }) => [
                styles.option,
                { flexDirection: rtl ? 'row-reverse' : 'row' },
                i < PRODUCT_SORTS.length - 1 && styles.rule,
                pressed && styles.optionPressed,
              ]}
            >
              <View style={[styles.flex, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
                <Text style={[styles.optionLabel, { fontFamily: familyFor(on ? 'bodySemi' : 'body', rtl) }]}>{t(sortLabel(option))}</Text>
                {why ? <Text variant="hint">{t(why)}</Text> : null}
              </View>
              <Mark on={on} />
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const useStyles = themed(({ C }) => ({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  option: { alignItems: 'center', gap: Spacing.three, minHeight: 56, paddingVertical: Spacing.two },
  optionPressed: { backgroundColor: C.surface },
  optionLabel: { fontSize: 16, lineHeight: 22, color: C.text },
  rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
}));
