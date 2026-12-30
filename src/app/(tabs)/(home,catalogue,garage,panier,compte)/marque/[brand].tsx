import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { catalogueApi, productsApi, type ProductSort } from '@/api/catalogue';
import { Button } from '@/components/ui/button';
import { MakerSign, SignGlow } from '@/components/ui/maker-sign';
import { PartImage } from '@/components/ui/part-image';
import { Pill } from '@/components/ui/pill';
import { ProductGrid } from '@/components/ui/product-grid';
import { Rail } from '@/components/ui/rail';
import { ProductListSkeleton, Skeleton } from '@/components/ui/skeleton';
import { SortChip, SortSheet } from '@/components/ui/sort-sheet';
import { StageDock, StageHead } from '@/components/ui/stage-head';
import { Empty, Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useMoreProducts } from '@/hooks/use-more-products';
import { useResource } from '@/hooks/use-resource';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { useGarage } from '@/store/garage';

/**
 * One parts maker, from a "Nos marques" tile.
 *
 * Its sign in the light, its name once, how many of its parts the shop has,
 * and the car they are judged for: the head every page of parts has
 * (ui/stage-head). Then one row of pills — the order, only what fits the
 * car, each family it has parts in — and the parts, the first of them whole
 * on the first screen. The page had the name five times over and two titles
 * before the first part; what is left says it once.
 *
 * A family is a filter, not a door: tapped, the list keeps only that family;
 * tapped again, it lets go. No tile names the maker: every part here is its.
 */
export default function BrandScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const { brand, brandName } = useLocalSearchParams<{ brand: string; brandName?: string }>();
  const engineId = useGarage((s) => s.active?.engineId);
  const [sort, setSort] = useState<ProductSort>('relevance');
  const [sorting, setSorting] = useState(false);
  const [family, setFamily] = useState<string | null>(null);
  const [fitsOnly, setFitsOnly] = useState(false);
  const fits = fitsOnly && Boolean(engineId);

  const loadPageInfo = useCallback((signal: AbortSignal) => catalogueApi.brand(brand, signal), [brand]);
  const info = useResource(loadPageInfo);
  const loadPage = useCallback(
    (page: number, signal: AbortSignal) => productsApi.ofBrand(brand, { engineId, sort, page, family: family ?? undefined, fitsOnly: fits }, signal),
    [brand, engineId, sort, family, fits],
  );
  const load = useCallback((signal: AbortSignal) => loadPage(1, signal), [loadPage]);
  const products = useResource(load);
  const more = useMoreProducts(products, [brand, engineId, sort, family ?? '', fits].join('|'), loadPage);

  const maker = info.status === 'loaded' ? info.data.brand : null;
  const families = info.status === 'loaded' ? info.data.families : [];
  const title = String(maker?.name || brandName || (products.status === 'loaded' && products.data.products[0]?.brand) || brand);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  // "Compatibles" only where it would leave something out. What the last
  // whole list said, so that the pill stays while a narrower one loads.
  const [offer, setOffer] = useState<{ engineId: string; count?: number } | null>(null);
  const whole = products.status === 'loaded' && !fits && !family ? products.data : null;
  const fitting = whole ? whole.products.filter((p) => p.fitment === 'FITS').length : 0;
  const next = whole && engineId && fitting > 0 && fitting < whole.total ? { engineId, count: whole.total <= whole.products.length ? fitting : undefined } : whole ? null : offer;
  if (next?.engineId !== offer?.engineId || next?.count !== offer?.count) setOffer(next);
  const filtered = fits || family !== null || sort !== 'relevance';

  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/catalogue'));
  const [headHeight, setHeadHeight] = useState(300);
  const y = useSharedValue(0);

  const head = (
    <View style={styles.bleed}>
      <StageHead
        title={title}
        line={maker ? t('catalog.partCount', { n: maker.productCount }) : undefined}
        // Hung high: the car's pill lies under it and not over it.
        art={(size) => (
          <View style={{ height: size }}>
            <MakerSign name={title} slug={brand} logoUrl={maker?.logoUrl ?? null} size={size} />
          </View>
        )}
        // The sign's middle: under the clock, the title's line and half its own height.
        behind={<SignGlow logoUrl={maker?.logoUrl ?? null} rtl={rtl} middle={(insets.top + Spacing.two + Tap.min + 47) / headHeight} />}
        y={y}
        onBack={back}
        onHeight={setHeadHeight}
      />
      <View style={styles.sheet}>
        {/* One row that scrolls and stays where it was scrolled to: a family
            far along it, tapped, no longer sends it back to the first. */}
        <Rail contentContainerStyle={[styles.pills, row]} testID="brand-families">
          <SortChip sort={sort} strong onPress={() => setSorting(true)} />
          {offer && offer.engineId === engineId ? (
            <Pill
              label={t('search.fits')}
              count={offer.count}
              icon="check-circle"
              tone={C.success}
              selected={fits}
              hint={t('look.onlyFits')}
              onPress={() => {
                feel.tick();
                setFitsOnly((v) => !v);
              }}
              testID="brand-fits"
            />
          ) : null}
          {info.status === 'loading'
            ? [116, 148, 124].map((width) => <Skeleton key={width} style={{ width, height: Tap.min, borderRadius: Radius.pill }} />)
            : families.length > 1
              ? families.map((f) => (
                  <Pill
                    key={f.id}
                    label={f.name}
                    count={f.productCount}
                    picture={<PartImage slug={f.slug} imageUrl={f.imageUrl} size={f.imageUrl ? 30 : 24} fit="cover" />}
                    selected={family === f.slug}
                    spoken={`${f.name}, ${t('catalog.partCount', { n: f.productCount })}`}
                    onPress={() => {
                      feel.tick();
                      setFamily((now) => (now === f.slug ? null : f.slug));
                    }}
                    testID={`brand-family-${f.slug}`}
                  />
                ))
              : null}
        </Rail>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false, title }} />
      <SortSheet visible={sorting} sort={sort} onChoose={setSort} onClose={() => setSorting(false)} />
      {/* One list whatever the parts are doing, so the head and its pills
          stay where they are while a family's parts load. */}
      <ProductGrid
        products={products.status === 'loaded' ? more.products : []}
        makers={false}
        y={y}
        onEndReached={products.status === 'loaded' ? more.loadMore : undefined}
        header={head}
        footer={
          products.status === 'loading' ? (
            <ProductListSkeleton />
          ) : products.status === 'failed' ? (
            <View style={styles.state}>
              <Failed failure={products.failure} onRetry={products.retry} />
            </View>
          ) : products.data.products.length === 0 ? (
            <View style={styles.state}>
              {filtered ? (
                <>
                  <Empty title={t('catalog.noMatch')} />
                  <Button
                    label={t('catalog.clearFilters')}
                    variant="secondary"
                    onPress={() => {
                      setSort('relevance');
                      setFamily(null);
                      setFitsOnly(false);
                    }}
                  />
                </>
              ) : (
                <Empty title={t('catalog.empty')} body={t('catalog.emptyWhy')} />
              )}
            </View>
          ) : more.loadingMore ? (
            <View style={styles.more}>
              <ActivityIndicator color={C.textMuted} />
            </View>
          ) : more.failedMore ? (
            <View style={styles.more}>
              <Text variant="hint">{t('catalog.moreFailed')}</Text>
              <Button label={t('catalog.moreRetry')} variant="secondary" onPress={more.loadMore} />
            </View>
          ) : null
        }
      />
      <StageDock title={title} y={y} height={headHeight} onBack={back} />
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { flex: 1, backgroundColor: C.background },
  // The grid pads its content by 16; the head runs edge to edge.
  bleed: { marginHorizontal: -Spacing.three },
  sheet: {
    marginTop: -Radius.sheet,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one,
    backgroundColor: C.background,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
  },
  pills: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  state: { minHeight: 280, gap: Spacing.three },
  more: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
}));
