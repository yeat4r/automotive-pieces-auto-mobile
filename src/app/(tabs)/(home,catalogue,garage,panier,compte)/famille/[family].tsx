import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { catalogueApi, type ProductSort, productsApi, type Family } from '@/api/catalogue';
import { PartImage } from '@/components/ui/part-image';
import { ProductGrid } from '@/components/ui/product-grid';
import { ProductListSkeleton } from '@/components/ui/skeleton';
import { StageAction, StageDock, StageHead } from '@/components/ui/stage-head';
import { Empty, Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { track } from '@/services/analytics';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { Rail } from '@/components/ui/rail';
import { Button } from '@/components/ui/button';
import { SortChip, SortSheet } from '@/components/ui/sort-sheet';
import { useMoreProducts } from '@/hooks/use-more-products';

/**
 * One family of parts — the reference's "Freinage" screen.
 *
 * A short head (components/ui/stage-head) with the family's picture (the one
 * uploaded in /admin, else the website's illustration), its name, a line of
 * the shop's voice and the way to search inside it; then a white sheet with
 * the subcategories as chips and the parts two to a row. Every tile is
 * judged against the car in the garage.
 *
 * The title comes from the catalogue itself, so a link that arrives with
 * only the slug still says "Freinage" rather than "Catalogue".
 */
const TAGLINES: Record<string, DictKey> = {
  freinage: 'look.tag.freinage',
  filtres: 'look.tag.filtres',
  suspension: 'look.tag.suspension',
  moteur: 'look.tag.moteur',
  eclairage: 'look.tag.eclairage',
};

export default function FamilyScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const {
    family,
    familyName,
    subcategory: initialSubcategory,
    brand: initialBrand,
  } = useLocalSearchParams<{
    family: string;
    familyName?: string;
    subcategory?: string;
    /** Opened from a maker's page: that maker already chosen. */
    brand?: string;
  }>();

  const active = useGarage((s) => s.active);
  const engineId = active?.engineId;
  const [subcategory, setSubcategory] = useState<string | null>(initialSubcategory ?? null);
  // Sort and filters: the order (a sheet of five), on the shelf only, marked
  // down, one brand.
  const [sort, setSort] = useState<ProductSort>('relevance');
  const [sorting, setSorting] = useState(false);
  const [inStock, setInStock] = useState(false);
  const [onSale, setOnSale] = useState(false);
  // "Va sur ma voiture": only the parts the shop confirmed for the active
  // car. Off without a car — there is nothing to be compatible with.
  const [fitsOnly, setFitsOnly] = useState(false);
  const fits = fitsOnly && Boolean(engineId);
  const [brand, setBrand] = useState<string | null>(initialBrand ?? null);
  const filtered = sort !== 'relevance' || inStock || onSale || fits || Boolean(brand);

  const loadFamilies = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(loadFamilies);
  const loadPage = useCallback(
    (page: number, signal: AbortSignal) =>
      productsApi.inFamily(
        family,
        { engineId, subcategorySlug: subcategory ?? undefined, sort, inStock, onSale, fitsOnly: fits, brand: brand ?? undefined, page },
        signal,
      ),
    [family, engineId, subcategory, sort, inStock, onSale, fits, brand],
  );
  const loadProducts = useCallback((signal: AbortSignal) => loadPage(1, signal), [loadPage]);
  const products = useResource(loadProducts);
  // Every page after the first, as the grid's end comes into view.
  const more = useMoreProducts(products, [family, engineId, subcategory, sort, inStock, onSale, fits, brand].join('|'), loadPage);
  const onSaleCount = products.status === 'loaded' ? (products.data.facets?.onSale ?? 0) : 0;
  // The brand chips stay put while a filtered page loads (adjusted during
  // render, not in an effect).
  const [brands, setBrands] = useState<{ name: string; slug: string; count: number }[]>([]);
  const loadedBrands = products.status === 'loaded' ? (products.data.facets?.brands ?? []) : null;
  if (loadedBrands && loadedBrands !== brands && JSON.stringify(loadedBrands) !== JSON.stringify(brands)) setBrands(loadedBrands);
  useEffect(() => {
    track('category_viewed', { family, subcategory, vehicle: Boolean(engineId) });
  }, [family, subcategory, engineId]);

  const current = useMemo<Family | undefined>(
    () => (families.status === 'loaded' ? families.data.find((f) => f.slug === family) : undefined),
    [families, family],
  );
  const subcategories = current?.subcategories ?? [];
  const name = current?.name ?? familyName ?? '';
  const tagline = TAGLINES[family] ? t(TAGLINES[family]) : current ? t('look.tag.default', { n: current.productCount }) : '';
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  const back = () => (router.canGoBack() ? router.back() : router.navigate('/catalogue'));
  const [heroHeight, setHeroHeight] = useState(260);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const { refreshControl, gauge } = usePullRefresh(y, { top: insets.top });

  const search = () => router.push({ pathname: '/recherche', params: { family, familyName: name } });
  const searchLabel = t('search.inside', { family: name });

  const head = (
    <View>
      <StageHead
        title={name}
        line={tagline}
        art={(size) => <PartImage slug={family} imageUrl={current?.imageUrl} size={size} label={name} fit={current?.imageUrl ? 'cover' : 'contain'} />}
        action={<StageAction icon="search" label={searchLabel} onPress={search} testID="family-search" />}
        y={y}
        onBack={back}
        onHeight={setHeroHeight}
      />

      <View style={styles.sheet}>
        {subcategories.length > 0 ? (
          <Rail
            style={styles.chipBar}
            contentContainerStyle={[styles.chips, row]}
          >
            <Chip label={t('catalog.allOf')} selected={subcategory === null} onPress={() => setSubcategory(null)} />
            {subcategories.map((sub) => (
              <Chip key={sub.id} label={sub.name} selected={subcategory === sub.slug} onPress={() => setSubcategory(sub.slug)} />
            ))}
          </Rail>
        ) : null}
        <Rail style={styles.chipBar} contentContainerStyle={[styles.chips, row]}>
          <SortChip sort={sort} onPress={() => setSorting(true)} />
          {engineId ? (
            <Chip
              label={t('catalog.fitsMine')}
              selected={fits}
              onPress={() => {
                track('filter_applied', { family, filter: 'fits', value: !fits });
                setFitsOnly((v) => !v);
              }}
            />
          ) : null}
          <Chip label={t('catalog.inStock')} selected={inStock} onPress={() => setInStock((v) => !v)} />
          {/* Only when the shop has marked something down here: a filter
              that always empties the list is a promise the shop cannot keep. */}
          {onSaleCount > 0 || onSale ? (
            <Chip label={t('catalog.onSale')} selected={onSale} onPress={() => setOnSale((v) => !v)} />
          ) : null}
          {brands.length > 1
            ? brands.map((b) => (
                <Chip key={b.slug} label={b.name} selected={brand === b.slug} onPress={() => setBrand((cur) => (cur === b.slug ? null : b.slug))} />
              ))
            : null}
        </Rail>
        <View style={[row, styles.sectionHead]}>
          <Text style={[styles.section, { fontFamily: familyFor('heading', rtl) }]}>{t('look.ourProducts')}</Text>
          {products.status === 'loaded' ? (
            <Text variant="hint" tone={C.textMuted}>
              {t('catalog.resultCount', { n: products.data.total })}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false, title: name }} />
      <SortSheet
        visible={sorting}
        sort={sort}
        onChoose={(next) => {
          setSort(next);
          track('catalogue_sorted', { family, sort: next });
        }}
        onClose={() => setSorting(false)}
      />
      {products.status === 'loaded' && products.data.products.length > 0 ? (
        <ProductGrid
          products={more.products}
          y={y}
          header={<View style={styles.bleed}>{head}</View>}
          onEndReached={more.loadMore}
          footer={
            more.loadingMore ? (
              <View style={[styles.more, row]} accessibilityLiveRegion="polite">
                <ActivityIndicator color={C.textMuted} />
                <Text variant="hint">{t('catalog.moreLoading')}</Text>
              </View>
            ) : more.failedMore ? (
              <View style={styles.moreFailed}>
                <Text variant="hint" style={styles.center}>
                  {t('catalog.moreFailed')}
                </Text>
                <Button label={t('catalog.moreRetry')} variant="secondary" onPress={more.loadMore} />
              </View>
            ) : more.hasMore ? null : more.products.length > 6 ? (
              <Text variant="hint" tone={C.textFaint} style={[styles.center, styles.more]}>
                {t('catalog.shownOf', { shown: more.products.length, total: more.total })}
              </Text>
            ) : null
          }
        />
      ) : (
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={[styles.fill, { paddingBottom: tabBarSpace }]} refreshControl={refreshControl}>
          {head}
          <View style={styles.pad}>
            {products.status === 'loading' ? (
              <ProductListSkeleton />
            ) : products.status === 'failed' ? (
              <Failed failure={products.failure} onRetry={products.retry} />
            ) : (
              filtered ? (
                <View style={styles.noMatch}>
                  <Empty title={t('catalog.noMatch')} body={null} />
                  <Button
                    label={t('catalog.clearFilters')}
                    variant="secondary"
                    onPress={() => {
                      setSort('relevance');
                      setInStock(false);
                      setOnSale(false);
                      setBrand(null);
                    }}
                  />
                </View>
              ) : (
                <Empty title={t('catalog.empty')} body={t('catalog.emptyWhy')} />
              )
            )}
          </View>
        </Animated.ScrollView>
      )}
      {products.status === 'loaded' && products.data.products.length > 0 ? null : gauge}
      <StageDock title={name} y={y} height={heroHeight} onBack={back} action={<StageAction icon="search" label={searchLabel} onPress={search} />} />
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && !selected && styles.chipPressed]}
    >
      <Text variant="hint" tone={selected ? C.onInk : C.text} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  noMatch: { gap: Spacing.three },
  root: { flex: 1, backgroundColor: C.background },
  fill: { flexGrow: 1 },
  // The grid pads its content by 16; the head runs edge to edge.
  bleed: { marginHorizontal: -Spacing.three },
  sheet: {
    marginTop: -Radius.sheet,
    backgroundColor: C.background,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  chipBar: { flexGrow: 0, flexShrink: 0 },
  chips: { gap: Spacing.two, paddingBottom: Spacing.three },
  chip: {
    minHeight: Tap.min,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.chip,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  chipSelected: { backgroundColor: C.ink },
  chipPressed: { backgroundColor: C.surface },
  sectionHead: { alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: Spacing.two },
  section: { fontSize: 19, lineHeight: 25, color: C.text },
  pad: { padding: Spacing.three },
  more: { justifyContent: 'center', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  moreFailed: { gap: Spacing.two, paddingVertical: Spacing.three },
  center: { textAlign: 'center' },
}));
