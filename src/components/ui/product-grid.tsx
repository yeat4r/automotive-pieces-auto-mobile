import { useEffect, useRef, type ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Product, ProductPage } from '@/api/catalogue';
import { Spacing } from '@/constants/theme';
import type { ProductList } from '@/hooks/use-more-products';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import type { Resource } from '@/hooks/use-resource';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { AT_ONCE, between, Ease, Move, timed } from '@/lib/motion';
import { Button } from './button';
import { Dots } from './dots';
import { GhostTile, ProductTile } from './product-tile';
import { Failed } from './states';
import { Text } from './text';

/** Two and a half rows: what is under a page's head, and the promise of more. */
const GHOSTS = 3;
/** What is left of a list that is about to be another one. */
const DIMMED = 0.28;
/** One list in the place of another is seen to be another, however quickly it came. */
const AT_LEAST = 0.5;
/** All of the new one's parts are in by then, the first of them long before. */
const COMES = 620;
/** The first ones come one after the other; further down nobody is looking. */
const APART = 0.055;
const LAST = 7;

type Ghosts = { ghost: number };
type Pair = (Product | null)[];

/**
 * Parts two to a row, the reference's product grid, and everything that can
 * be true of it: on its way, there, being replaced, empty, not to be had.
 * A FlatList, so a family of four hundred parts renders what is on screen
 * and not the rest. An odd last tile keeps its half width (an empty spacer
 * takes the other half) rather than stretching into a banner.
 *
 * It is one list whatever the parts are doing, so the page's head and its
 * pills are never drawn again under the finger that has just used them. And
 * the tiles are one set of cards: while a filter loads, what is written on
 * them goes faint, and what is written next comes up in its place. An answer
 * that is there at once is simply there.
 *
 * Under Arabic the pair is reversed, so the first part sits on the right
 * where a right-to-left reader starts.
 */
export function ProductGrid({
  first,
  list,
  header,
  empty,
  after,
  y,
  makers = true,
  verdicts = true,
}: {
  /** The first page, as it was asked for (hooks/use-resource). */
  first: Resource<ProductPage>;
  /** All that is shown of it (hooks/use-more-products). */
  list: ProductList;
  header?: ReactElement | null;
  /** When the answer is that there is nothing. */
  empty?: ReactElement | null;
  /** Under the last part, once there is no more to come. */
  after?: ReactElement | null;
  /** Follows how far the list has gone, for a screen whose head or bar moves with it. */
  y?: SharedValue<number>;
  /** Whether each tile names its maker: not on a maker's own page. */
  makers?: boolean;
  /** Whether each tile says if it fits: not where the page is about the ones that do. */
  verdicts?: boolean;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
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

  // `faint`: how far what is written has gone down. `came`: how far the next has come up, from as faint as that was (`from`).
  const asked = first.status === 'loading';
  const faint = useSharedValue(0);
  const from = useSharedValue(0);
  const came = useSharedValue(1);
  const { waiting } = list;
  const was = useRef({ asked: false, another: false });
  useEffect(() => {
    if (asked) faint.set(withDelay(AT_ONCE, withTiming(1, timed(180, Ease.inOut))));
    else if (was.current.asked) {
      from.set(Math.max(faint.get(), was.current.another ? AT_LEAST : 0));
      faint.set(0);
      came.set(0);
      came.set(withTiming(1, timed(COMES, Easing.linear)));
    }
    was.current = { asked, another: waiting };
  }, [asked, waiting, faint, from, came]);
  const by = { faint, from, came };

  const rows: (Pair | Ghosts)[] = [];
  if (asked && !waiting) for (let i = 0; i < GHOSTS; i++) rows.push({ ghost: i });
  else for (let i = 0; i < list.products.length; i += 2) rows.push([list.products[i], list.products[i + 1] ?? null]);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  const foot =
    first.status === 'loading' ? null : first.status === 'failed' ? (
      <Animated.View key="failed" entering={Move.comes} style={styles.state}>
        <Failed failure={first.failure} onRetry={first.retry} />
      </Animated.View>
    ) : rows.length === 0 ? (
      <Animated.View key="empty" entering={Move.comes} style={styles.state}>
        {empty}
      </Animated.View>
    ) : list.loadingMore ? (
      <View key="more" style={styles.more} accessibilityLiveRegion="polite">
        <Dots size={6} color={C.textMuted} label={t('catalog.moreLoading')} />
      </View>
    ) : list.failedMore ? (
      <View key="retry" style={styles.more}>
        <Text variant="hint" style={styles.center}>
          {t('catalog.moreFailed')}
        </Text>
        <Button label={t('catalog.moreRetry')} variant="secondary" onPress={list.loadMore} style={styles.retry} />
      </View>
    ) : list.hasMore ? null : (
      (after ?? null)
    );

  return (
    <>
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={rows}
        keyExtractor={(pair) => ('ghost' in pair ? `ghost-${pair.ghost}` : pair[0]!.id)}
        ListHeaderComponent={header ?? undefined}
        ListFooterComponent={foot ?? undefined}
        onEndReached={first.status === 'loaded' ? list.loadMore : undefined}
        onEndReachedThreshold={0.6}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { paddingBottom: tabBarSpace }]}
        accessibilityState={{ busy: asked }}
        renderItem={({ item: pair, index }) =>
          'ghost' in pair ? (
            <View style={[styles.row, row]}>
              <GhostTile />
              <GhostTile />
            </View>
          ) : (
            <View style={[styles.row, row]}>
              {pair.map((p, i) => (p ? <Cell key={p.id} product={p} maker={makers} verdict={verdicts} order={index * 2 + i} by={by} /> : <View key={`gap-${i}`} style={styles.spacer} />))}
            </View>
          )
        }
      />
      {gauge}
    </>
  );
}

/** One part, as faint or as clear as its turn in the list makes it. */
function Cell({ order, by, ...tile }: { product: Product; maker: boolean; verdict: boolean; order: number; by: { faint: SharedValue<number>; from: SharedValue<number>; came: SharedValue<number> } }) {
  const start = Math.min(order, LAST) * APART;
  const shade = useAnimatedStyle(() => {
    const left = by.from.get() * (1 - between(by.came.get(), start, start + 0.5));
    const gone = Math.max(by.faint.get(), left);
    return { opacity: 1 - (1 - DIMMED) * gone, transform: [{ translateY: gone * 6 }] };
  });
  return <ProductTile {...tile} shade={shade} />;
}

const useStyles = themed(() => ({
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.two, width: '100%', maxWidth: 800, alignSelf: 'center' },
  row: { gap: Spacing.two, alignItems: 'stretch' },
  spacer: { flex: 1 },
  state: { minHeight: 280, gap: Spacing.three },
  more: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  center: { textAlign: 'center' },
  retry: { alignSelf: 'stretch' },
}));
