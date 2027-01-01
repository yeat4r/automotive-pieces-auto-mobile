import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Product } from '@/api/catalogue';
import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/provider';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { ProductTile } from './product-tile';

/**
 * Parts two to a row, the reference's product grid. A FlatList, so a family
 * of four hundred parts renders what is on screen and not the rest. An odd
 * last tile keeps its half width (an empty spacer takes the other half)
 * rather than stretching into a banner.
 *
 * Under Arabic the pair is reversed, so the first part sits on the right
 * where a right-to-left reader starts.
 */
export function ProductGrid({
  products,
  header,
  footer,
  onEndReached,
  y,
  makers = true,
  verdicts = true,
}: {
  products: Product[];
  header?: React.ReactElement | null;
  footer?: React.ReactElement | null;
  onEndReached?: () => void;
  /** Follows how far the list has gone, for a screen whose head or bar moves with it. */
  y?: SharedValue<number>;
  /** Whether each tile names its maker: not on a maker's own page. */
  makers?: boolean;
  /** Whether each tile says if it fits: not where the page is about the ones that do. */
  verdicts?: boolean;
}) {
  const { rtl } = useI18n();
  // Inside a tab's stack: the list ends above the tab bar (components/tab-header).
  const tabBarSpace = useTabBarSpace();
  const own = useSharedValue(0);
  const at = y ?? own;
  const insets = useSafeAreaInsets();
  // Its pages open on a head of their own, under the clock (ui/stage-head).
  const { refreshControl, gauge } = usePullRefresh(at, { top: insets.top });
  const onScroll = useAnimatedScrollHandler((e) => {
    at.set(e.contentOffset.y);
  });
  const rows: (Product | null)[][] = [];
  for (let i = 0; i < products.length; i += 2) rows.push([products[i], products[i + 1] ?? null]);

  return (
    <>
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={rows}
        keyExtractor={(pair) => pair[0]!.id}
        ListHeaderComponent={header ?? undefined}
        ListFooterComponent={footer ?? undefined}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.6}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { paddingBottom: tabBarSpace }]}
        renderItem={({ item: pair }) => (
          <View style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {pair.map((p, i) => (p ? <ProductTile key={p.id} product={p} maker={makers} verdict={verdicts} /> : <View key={`gap-${i}`} style={styles.spacer} />))}
          </View>
        )}
      />
      {gauge}
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.two, width: '100%', maxWidth: 800, alignSelf: 'center' },
  row: { gap: Spacing.two, alignItems: 'stretch' },
  spacer: { flex: 1 },
});
