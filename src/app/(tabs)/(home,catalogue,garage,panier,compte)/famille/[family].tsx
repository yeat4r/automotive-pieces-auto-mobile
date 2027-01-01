import { Feather } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useSharedValue } from 'react-native-reanimated';

import { catalogueApi, type ProductSort, productsApi, type Family } from '@/api/catalogue';
import { Pill } from '@/components/ui/pill';
import { PartImage } from '@/components/ui/part-image';
import { ProductGrid } from '@/components/ui/product-grid';
import { StageAction, StageDock, StageHead } from '@/components/ui/stage-head';
import { Empty } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { familyFor, IconSize, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { track } from '@/services/analytics';
import { Rail } from '@/components/ui/rail';
import { Button } from '@/components/ui/button';
import { SortChip, SortSheet } from '@/components/ui/sort-sheet';
import { useMoreProducts } from '@/hooks/use-more-products';
import { feel } from '@/lib/haptics';
import { Move } from '@/lib/motion';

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
  const filtered = inStock || onSale || fits || Boolean(brand);
  const unfilter = () => {
    setInStock(false);
    setOnSale(false);
    setFitsOnly(false);
    setBrand(null);
  };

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
  const list = useMoreProducts(products, { key: [family, engineId, subcategory, sort, inStock, onSale, fits, brand].join('|'), about: `${family}|${engineId}`, fetchPage: loadPage });
  const onSaleCount = list.facets?.onSale ?? 0;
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
            <Pill as="filter" label={t('catalog.allOf')} selected={subcategory === null} onPress={() => setSubcategory(null)} />
            {subcategories.map((sub) => (
              <Pill as="filter" key={sub.id} label={sub.name} selected={subcategory === sub.slug} onPress={() => setSubcategory(sub.slug)} />
            ))}
          </Rail>
        ) : null}
        <Rail style={styles.chipBar} contentContainerStyle={[styles.chips, row]}>
          <SortChip sort={sort} onPress={() => setSorting(true)} />
          {engineId ? (
            <Pill
              as="filter"
              label={t('catalog.fitsMine')}
              selected={fits}
              onPress={() => {
                track('filter_applied', { family, filter: 'fits', value: !fits });
                setFitsOnly((v) => !v);
              }}
            />
          ) : null}
          <Pill as="filter" label={t('catalog.inStock')} selected={inStock} onPress={() => setInStock((v) => !v)} />
          {/* Only when the shop has marked something down here: a filter
              that always empties the list is a promise the shop cannot keep. */}
          {onSaleCount > 0 || onSale ? <Pill as="filter" label={t('catalog.onSale')} selected={onSale} onPress={() => setOnSale((v) => !v)} /> : null}
          {brands.length > 1
            ? brands.map((b) => <Pill key={b.slug} as="filter" label={b.name} selected={brand === b.slug} onPress={() => setBrand((cur) => (cur === b.slug ? null : b.slug))} />)
            : null}
        </Rail>
        <View style={[row, styles.sectionHead]}>
          <Text style={[styles.section, { fontFamily: familyFor('heading', rtl) }]}>{t('look.ourProducts')}</Text>
          <View style={[row, styles.found]}>
            {products.status === 'loaded' || list.waiting ? (
              <Animated.View key={list.total} entering={Move.comes}>
                <Text variant="hint" tone={C.textMuted} accessibilityLiveRegion="polite">
                  {t('catalog.resultCount', { n: list.total })}
                </Text>
              </Animated.View>
            ) : null}
            {/* Beside what the filters leave, and not among them: the pills never move under the finger. */}
            {filtered ? (
              <Animated.View entering={Move.pops} exiting={Move.goes}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('catalog.clearFilters')}
                  onPress={() => {
                    feel.tick();
                    unfilter();
                  }}
                  style={({ pressed }) => [styles.off, pressed && styles.offPressed]}
                  testID="family-clear"
                >
                  <Feather name="x-circle" size={IconSize.medium} color={C.text} />
                </Pressable>
              </Animated.View>
            ) : null}
          </View>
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
      <ProductGrid
        first={products}
        list={list}
        y={y}
        header={<View style={styles.bleed}>{head}</View>}
        empty={
          filtered || subcategory !== null ? (
            <>
              <Empty title={t('catalog.noMatch')} />
              <Button
                label={t('catalog.clearFilters')}
                variant="secondary"
                onPress={() => {
                  unfilter();
                  setSubcategory(null);
                }}
              />
            </>
          ) : (
            <Empty title={t('catalog.empty')} body={t('catalog.emptyWhy')} />
          )
        }
        after={
          list.products.length > 6 ? (
            <Text variant="hint" tone={C.textFaint} style={styles.end}>
              {t('catalog.shownOf', { shown: list.products.length, total: list.total })}
            </Text>
          ) : null
        }
      />
      <StageDock title={name} y={y} height={heroHeight} onBack={back} action={<StageAction icon="search" label={searchLabel} onPress={search} />} />
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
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
  // From edge to edge: a pill goes out of the screen, not out of a margin.
  chipBar: { flexGrow: 0, flexShrink: 0, marginHorizontal: -Spacing.three },
  chips: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  // As tall with the way to take the filters off as without it.
  sectionHead: { alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, minHeight: Tap.min },
  section: { flexShrink: 1, fontSize: 19, lineHeight: 25, color: C.text },
  found: { alignItems: 'center' },
  off: { width: Tap.min, height: Tap.min, marginHorizontal: -6, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center' },
  offPressed: { backgroundColor: C.surface },
  end: { textAlign: 'center', paddingVertical: Spacing.four },
}));
