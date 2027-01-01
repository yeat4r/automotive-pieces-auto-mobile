import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { catalogueApi, productsApi, type Product, type ProductPage } from '@/api/catalogue';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PartImage } from '@/components/ui/part-image';
import { ProductGrid } from '@/components/ui/product-grid';
import { ProductTile } from '@/components/ui/product-tile';
import { Rail } from '@/components/ui/rail';
import { ProductListSkeleton } from '@/components/ui/skeleton';
import { StageDock, StageHead } from '@/components/ui/stage-head';
import { Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { Tick } from '@/components/ui/tick';
import { familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { useMoreProducts } from '@/hooks/use-more-products';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useResource } from '@/hooks/use-resource';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { CarKey } from '@/illustrations/car-key';
import { track } from '@/services/analytics';
import { useGarage } from '@/store/garage';

const NONE: ProductPage = { products: [], total: 0, page: 1, perPage: 0, hasMore: false };

/**
 * What the shop has confirmed fits this car.
 *
 * The narrowest and most valuable list in the app, and the one that has to be
 * most careful about what it claims. Every part here has a real
 * `ProductFitment` joining it to that engine — somebody at the shop recorded
 * it. Parts with no fitment data are not in this list, even though plenty of
 * them would fit, because "compatible avec votre véhicule" is a promise and
 * the database can only back it for the rows it actually holds.
 *
 * That makes the empty state a common one for now, and it is written to say
 * so plainly: not "aucun résultat", which reads as the shop having nothing,
 * but that fitment is recorded part by part and is still partial, with the
 * catalogue one tap away (`BRIEF.md` §8).
 *
 * Laid out as a family's page is, two parts to a row under the same head, and
 * what is true of all of them is said once, at the top, rather than on each.
 * The leads still to be confirmed come after, under their own name: they are
 * another promise.
 *
 * The engine arrives as a route param rather than being read from the store,
 * so the screen is about one specific car and survives the customer switching
 * the active vehicle in another tab while it is open. It falls back to the
 * active vehicle when opened without one.
 */
export default function CompatiblePartsScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, rtl } = useI18n();
  const tabBarSpace = useTabBarSpace();
  const { engine } = useLocalSearchParams<{ engine?: string }>();

  const active = useGarage((s) => s.active);
  const vehicles = useGarage((s) => s.vehicles);
  const hydrated = useGarage((s) => s.hydrated);
  const engineId = engine ?? active?.engineId;
  const vehicle = vehicles.find((v) => v.engineId === engineId) ?? active;

  const [family, setFamily] = useState<string | null>(null);
  const loadPage = useCallback(
    (page: number, signal: AbortSignal) =>
      !engineId ? Promise.resolve(NONE) : family ? productsApi.inFamily(family, { engineId, fitsOnly: true, page }, signal) : productsApi.fitsEngine(engineId, { page }, signal),
    [engineId, family],
  );
  const loadFirst = useCallback((signal: AbortSignal) => loadPage(1, signal), [loadPage]);
  const fits = useResource(loadFirst);
  const more = useMoreProducts(fits, `${engineId}|${family}`, loadPage);
  const loadLikely = useCallback((signal: AbortSignal) => (engineId ? productsApi.likelyForEngine(engineId, signal) : Promise.resolve(NONE)), [engineId]);
  const likely = useResource(loadLikely);
  const loadFamilies = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(loadFamilies);

  // The families there are confirmed parts in, as they come; they stay while one of them is looked at.
  const [found, setFound] = useState<{ engine: string | undefined; slugs: string[]; total: number }>({ engine: engineId, slugs: [], total: 0 });
  const all = family === null && fits.status === 'loaded' ? more.products : null;
  const slugs = all ? [...new Set(all.map((p) => p.familySlug))] : found.slugs;
  if (fits.status === 'loaded' && family === null && (found.engine !== engineId || found.total !== fits.data.total || slugs.length !== found.slugs.length)) setFound({ engine: engineId, slugs, total: fits.data.total });
  const named = families.status === 'loaded' ? families.data.filter((f) => slugs.includes(f.slug)) : [];

  const leads = likely.status === 'loaded' ? likely.data : null;
  const counted = found.engine === engineId && leads ? `${found.total}|${leads.total}` : null;
  useEffect(() => {
    if (!counted || !engineId) return;
    const [confirmed, toConfirm] = counted.split('|').map(Number);
    track('fitment_summary_seen', { engineId, confirmed, toConfirm });
  }, [counted, engineId]);

  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const { refreshControl, gauge } = usePullRefresh(y, { top: insets.top });
  const [headHeight, setHeadHeight] = useState(260);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/garage'));
  // The shop's inbox, with the car attached by the request screen.
  const ask = () => router.push('/demande');

  // Opened with no car at all — from a deep link, or after the last vehicle
  // was removed while this screen sat in the stack. Send them to the picker
  // rather than showing an empty list that blames the catalogue.
  if (hydrated && !engineId) {
    return (
      <View style={[styles.root, styles.centre]}>
        <Stack.Screen options={{ headerShown: true, title: t('fits.title') }} />
        <EmptyState scene art={<CarKey size={150} />} title={t('home.noVehicle')} body={t('home.noVehicleWhy')}>
          <Button label={t('home.chooseCar')} onPress={() => router.push('/garage/ajouter')} />
        </EmptyState>
      </View>
    );
  }

  const known = found.engine === engineId && (fits.status === 'loaded' || family !== null);
  const first = found.slugs[0] ?? null;
  const nothing = fits.status === 'loaded' && family === null && fits.data.total === 0;

  const head = (
    <View>
      <StageHead
        title={t('fits.title')}
        line={known ? t('fits.count', { n: found.total }) : undefined}
        car={vehicle}
        art={(size) =>
          first ? (
            <View>
              <PartImage slug={first} imageUrl={null} size={size} label="" />
              <Tick size={40} after={420} style={styles.confirmed} />
            </View>
          ) : (
            <CarKey size={Math.round(size * 0.86)} />
          )
        }
        y={y}
        onBack={back}
        onHeight={setHeadHeight}
      />
      <View style={styles.sheet}>
        {named.length > 1 ? (
          <Rail style={styles.chipBar} contentContainerStyle={[styles.chips, row]}>
            {[{ slug: null, name: t('catalog.allOf') }, ...named].map((f) => {
              const on = family === f.slug;
              return (
                <Pressable key={f.slug ?? 'all'} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setFamily(f.slug)} style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && !on && styles.chipPressed]}>
                  <Text variant="hint" tone={on ? C.onInk : C.text} numberOfLines={1}>
                    {f.name}
                  </Text>
                </Pressable>
              );
            })}
          </Rail>
        ) : null}
      </View>
    </View>
  );

  const toConfirm = leads && leads.products.length > 0 && family === null && !more.hasMore ? (
    <View style={styles.likely}>
      <View style={styles.likelyWords}>
        <Text accessibilityRole="header" style={[styles.section, align, { fontFamily: familyFor('heading', rtl) }]}>
          {t('fits.likelyTitle')}
        </Text>
        <Text variant="hint" style={align}>
          {t('fits.likelyWhy')}
        </Text>
      </View>
      <Pairs products={leads.products} />
      <Button label={t('fits.ask')} icon="message-circle" variant="secondary" onPress={ask} />
    </View>
  ) : null;

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false, title: t('fits.title') }} />
      {fits.status === 'loaded' && more.products.length > 0 ? (
        <ProductGrid
          products={more.products}
          verdicts={false}
          y={y}
          header={<View style={styles.bleed}>{head}</View>}
          onEndReached={more.loadMore}
          footer={
            more.loadingMore ? (
              <View style={styles.more} accessibilityLiveRegion="polite">
                <ActivityIndicator color={C.textMuted} />
              </View>
            ) : more.failedMore ? (
              <View style={styles.more}>
                <Button label={t('catalog.moreRetry')} variant="secondary" onPress={more.loadMore} />
              </View>
            ) : (
              toConfirm
            )
          }
        />
      ) : (
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: tabBarSpace }} showsVerticalScrollIndicator={false} refreshControl={refreshControl}>
          {head}
          <View style={styles.pad}>
            {fits.status === 'loading' ? (
              <ProductListSkeleton />
            ) : fits.status === 'failed' ? (
              <Failed failure={fits.failure} onRetry={fits.retry} />
            ) : nothing ? (
              <>
                <View style={styles.empty}>
                  <Text variant="sectionTitle" style={styles.centred}>
                    {t('fits.empty')}
                  </Text>
                  <Text variant="hint" style={styles.centred}>
                    {t('fits.emptyWhy')}
                  </Text>
                  {toConfirm ? null : <Button label={t('fits.ask')} icon="message-circle" onPress={ask} />}
                  <Button label={t('fits.browse')} variant="secondary" onPress={() => router.navigate('/catalogue')} />
                </View>
                {toConfirm}
              </>
            ) : null}
          </View>
        </Animated.ScrollView>
      )}
      {fits.status === 'loaded' && more.products.length > 0 ? null : gauge}
      <StageDock title={t('fits.title')} y={y} height={headHeight} onBack={back} />
    </View>
  );
}

/** Two to a row, for the few that are not a list of their own. */
function Pairs({ products }: { products: Product[] }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const rows: (Product | null)[][] = [];
  for (let i = 0; i < products.length; i += 2) rows.push([products[i], products[i + 1] ?? null]);
  return (
    <View style={styles.pairs}>
      {rows.map((pair) => (
        <View key={pair[0]!.id} style={[styles.pair, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          {pair.map((p, i) => (p ? <ProductTile key={p.id} product={p} /> : <View key={i} style={styles.spacer} />))}
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  centre: { justifyContent: 'center' },
  // The grid pads its content by 16; the head runs edge to edge.
  bleed: { marginHorizontal: -Spacing.three },
  confirmed: { right: 6, bottom: 10, borderColor: C.raised },
  sheet: { marginTop: -Radius.sheet, minHeight: Radius.sheet, backgroundColor: C.background, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, paddingTop: Spacing.three, paddingHorizontal: Spacing.three },
  chipBar: { flexGrow: 0, flexShrink: 0 },
  chips: { gap: Spacing.two, paddingBottom: Spacing.two },
  chip: { minHeight: Tap.min, justifyContent: 'center', paddingHorizontal: Spacing.three, borderRadius: Radius.chip, backgroundColor: C.card, ...Elevation.resting },
  chipOn: { backgroundColor: C.ink },
  chipPressed: { backgroundColor: C.surface },
  section: { fontSize: 19, lineHeight: 25, color: C.text },
  pad: { padding: Spacing.three },
  more: { paddingVertical: Spacing.four },
  likely: { gap: Spacing.three, paddingTop: Spacing.five, paddingBottom: Spacing.three },
  likelyWords: { gap: Spacing.one },
  pairs: { gap: Spacing.two },
  pair: { gap: Spacing.two, alignItems: 'stretch' },
  spacer: { flex: 1 },
  empty: { gap: Spacing.three, paddingTop: Spacing.three },
  centred: { textAlign: 'center' },
}));
