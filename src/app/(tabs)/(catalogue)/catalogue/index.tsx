import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { catalogueApi, productsApi, type Family } from '@/api/catalogue';
import { Arrive } from '@/components/arrive';
import { TabScroll } from '@/components/tab-scroll';
import { AdviceCard } from '@/components/ui/advice-card';
import { BrandStrip } from '@/components/ui/brand-strip';
import { FamilyName, NameGhost } from '@/components/ui/family-name';
import { Fold } from '@/components/ui/fold';
import { MakeLogo } from '@/components/ui/make-logo';
import { PartImage } from '@/components/ui/part-image';
import { PressScale } from '@/components/ui/press-scale';
import { ProductTile } from '@/components/ui/product-tile';
import { Rail } from '@/components/ui/rail';
import { SearchDocked, SearchLauncher } from '@/components/ui/search-launcher';
import { Ghost, Skeleton } from '@/components/ui/skeleton';
import { Empty, Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { ZoomFrom, ZoomLink } from '@/components/ui/zoom';
import { Brand, familyFor, IconSize, MaxContentWidth, Radius, Spacing, studioDisc, Tap } from '@/constants/theme';
import { useComing } from '@/hooks/use-coming';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { useI18n } from '@/i18n/provider';
import { useTextScale } from '@/lib/text-size';
import { NavCar } from '@/illustrations/vehicle';
import { useGarage } from '@/store/garage';
import { ltr } from '@/lib/format';

/**
 * The catalogue's top level, laid out around the three ways a customer
 * arrives at a part, in the order they convert:
 *
 *   by their car — the card at the top names the car the app is answering
 *   for and opens the parts the shop has confirmed for it, or asks for the
 *   car when there is none (every list judges parts against it);
 *
 *   by a deal — the parts the shop has marked down, as a row of real tiles
 *   with the add button on them, shown only while there are some (a
 *   compare-at price the owner set; nothing here invents a promotion);
 *
 *   by family — every family, best stocked first, four across: the sixteen
 *   of them on one screen. They had a box of their own to filter them; the
 *   search above finds a family as well as a part, and two boxes one under
 *   the other asked which one to use.
 *
 * Then the parts makers, and at the foot the way out for somebody who still
 * has not found it: a photo to the shop.
 *
 * The search box sits above everything, because a customer who scrolls into
 * "Freinage" looking for one pad can type it instead.
 *
 * Every family here holds at least one part — the API drops the empty
 * branches (reasoning on its route handler) and they reappear on their own
 * as stock arrives.
 */

export default function CatalogueScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const { width } = useWindowDimensions();
  // Four across on a phone, six on a tablet, fewer where a quarter of the
  // screen would not hold a word: a narrow phone, or a larger text setting.
  const column = Math.min(width, MaxContentWidth) - Spacing.three * 2;
  const holds = column / Math.min(useTextScale(), 1.8);
  const columns = holds >= 560 ? 6 : holds >= 310 ? 4 : holds >= 220 ? 3 : 2;
  const cell = (column - Spacing.two * 2) / columns;
  const engineId = useGarage((s) => s.active?.engineId);

  const load = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(load);
  const come = useComing(families.status === 'loaded');
  const loadDeals = useCallback((signal: AbortSignal) => productsApi.onSale(engineId, signal), [engineId]);
  const deals = useResource(loadDeals);

  const byStock = useMemo<Family[]>(
    () => (families.status === 'loaded' ? [...families.data].sort((a, b) => b.productCount - a.productCount) : []),
    [families],
  );
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const onSale = deals.status === 'loaded' ? deals.data.products : [];

  return (
    <TabScroll
      title={t('catalog.title')}
      dock={<SearchDocked />}
      dockAt={104}
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshes
    >
      <View style={[styles.column, styles.top]}>
        <SearchLauncher />
      </View>

      {families.status === 'failed' ? (
        <Failed failure={families.failure} onRetry={families.retry} />
      ) : families.status === 'loaded' && families.data.length === 0 ? (
        <Empty title={t('catalog.noFamilies')} body={t('catalog.emptyWhy')} />
      ) : (
        <>
          {/* Every family, four across as round drawings in one white card —
              the version customers knew, back by request; the picture grid
              was bigger but showed four families a screen instead of sixteen. */}
          <View style={styles.column}>
            <View style={styles.familyCard}>
              <Text style={[styles.title, styles.familyTitle, align, { fontFamily: familyFor('heading', rtl) }]}>{t('look.families')}</Text>
              {families.status === 'loading' ? (
                <Ghost key="ghosts" style={[styles.grid, row]}>
                  {Array.from({ length: columns * 4 }, (_, i) => (
                    <View key={i} style={[styles.cell, { width: `${100 / columns}%` }]}>
                      <Skeleton style={styles.discSkeleton} />
                      <NameGhost line={15} />
                    </View>
                  ))}
                </Ghost>
              ) : (
                // From the corner the page is read from, a diagonal at a time.
                <View key="families" style={[styles.grid, row]} testID="family-grid">
                  {byStock.map((f, i) => (
                    <Arrive key={f.id} by={come} order={Math.min(Math.floor(i / columns) + (i % columns), 7) * 0.4} rise={20} style={{ width: `${100 / columns}%` }}>
                      <ZoomLink href={{ pathname: '/famille/[family]', params: { family: f.slug, familyName: f.name } }}>
                        <PressScale
                          accessibilityRole="button"
                          accessibilityLabel={`${f.name}, ${t('catalog.partCount', { n: f.productCount })}`}
                          onPressIn={() => productsApi.prefetchFamily(f.slug, engineId)}
                          style={styles.cell}
                          scaleTo={0.94}
                        >
                          <ZoomFrom style={styles.disc}>
                            <PartImage slug={f.slug} imageUrl={f.imageUrl} size={f.imageUrl ? 64 : 44} label={f.name} fit="cover" drawn />
                          </ZoomFrom>
                          <FamilyName name={f.name} room={cell} style={styles.name} />
                        </PressScale>
                      </ZoomLink>
                    </Arrive>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* The shop's own markdowns, while there are any. */}
          <Fold open={onSale.length > 0} gap={Spacing.four}>
            {onSale.length > 0 ? (
              <View style={styles.section} testID="catalogue-deals">
                <View style={[styles.column, styles.sectionHead, row]}>
                  <View style={[styles.dealMark, row]}>
                    <Feather name="tag" size={IconSize.small} color={C.onAccent} />
                  </View>
                  <Text style={[styles.title, styles.flex, align, { fontFamily: familyFor('heading', rtl) }]}>{t('catalog.onSaleTitle')}</Text>
                  <Text variant="hint">{t('catalog.partCount', { n: deals.status === 'loaded' ? deals.data.total : onSale.length })}</Text>
                </View>
                <Rail contentContainerStyle={[styles.rail, row]}>
                  {onSale.map((p) => (
                    <View key={p.id} style={styles.dealTile}>
                      <ProductTile product={p} />
                    </View>
                  ))}
                </Rail>
              </View>
            ) : null}
          </Fold>

          <View style={[styles.column, styles.section]}>
            <ForMyCar />
          </View>

          <BrandStrip gap={Spacing.four} />

          <View style={[styles.column, styles.section]}>
            <AdviceCard title="look.cantFind" />
          </View>
        </>
      )}
    </TabScroll>
  );
}

/**
 * The car the lists are judged against — and the shortest way to what fits
 * it. With a car: its make's mark, its name, and "Pièces compatibles". With
 * none: why it is worth saying which car, and the picker.
 */
function ForMyCar() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const active = useGarage((s) => s.active);
  const hydrated = useGarage((s) => s.hydrated);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  if (!hydrated) return null;

  if (!active) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('catalog.addCar')}. ${t('catalog.addCarWhy')}`}
        onPress={() => router.push('/garage/ajouter')}
        style={({ pressed }) => [styles.car, styles.carEmpty, row, pressed && styles.carPressed]}
        testID="catalogue-car"
      >
        <View style={styles.carIcon}>
          <NavCar size={IconSize.feature} color={C.text} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.carName, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('catalog.addCar')}</Text>
          <Text variant="hint" style={align}>
            {t('catalog.addCarWhy')}
          </Text>
        </View>
        <Feather name="plus-circle" size={IconSize.large} color={C.text} />
      </Pressable>
    );
  }

  return (
    <View style={styles.car} testID="catalogue-car">
      <View style={[styles.carTop, row]}>
        <MakeLogo name={active.makeName} slug={active.makeSlug} size={44} lifted={false} />
        <View style={styles.flex}>
          <Text variant="hint" tone={C.textMuted} style={align}>
            {t('catalog.forCar')}
          </Text>
          <Text grow={1.4} style={[styles.carName, align, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={2}>
            {`${active.makeName} ${active.modelName}`}
          </Text>
          <Text variant="hint" tone={C.textMuted} numberOfLines={1} style={align}>
            {ltr(active.engineName)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('home.change')}, ${active.makeName} ${active.modelName}`}
          onPress={() => router.push('/garage')}
          hitSlop={8}
          style={styles.changeBtn}
        >
          <Text variant="hint" tone={C.text} style={styles.change}>
            {t('home.change')}
          </Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/pieces-compatibles', params: { engine: active.engineId } })}
        style={({ pressed }) => [styles.carCta, row, pressed && styles.carCtaPressed]}
      >
        <Feather name="check-circle" size={IconSize.medium} color={C.onAccent} />
        <Text style={[styles.carCtaText, { fontFamily: familyFor('display', rtl) }]}>{t('catalog.fitsCta')}</Text>
        <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={IconSize.medium} color={C.onAccent} />
      </Pressable>
    </View>
  );
}

const useStyles = themed(({ C, dark, Elevation }) => ({
  scroll: { gap: Spacing.four },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three },
  top: { gap: Spacing.three },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  section: { gap: Spacing.two },
  sectionHead: { alignItems: 'center', gap: Spacing.two },
  title: { fontSize: 19, lineHeight: 25, color: C.text },
  dealMark: { width: 28, height: 28, borderRadius: 14, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
  rail: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.one },
  dealTile: { width: 172 },
  familyCard: {
    backgroundColor: C.card,
    borderRadius: Radius.card,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    paddingHorizontal: Spacing.two,
    gap: Spacing.two,
    ...Elevation.resting,
  },
  familyTitle: { paddingHorizontal: Spacing.two },
  grid: { flexWrap: 'wrap', rowGap: Spacing.one },
  cell: { alignItems: 'center', gap: 6, paddingVertical: Spacing.one, borderRadius: Radius.tile },
  disc: {
    width: 64,
    height: 64,
    borderRadius: 32,
    ...(dark ? studioDisc(C) : { backgroundColor: C.surface }),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  discSkeleton: { width: 64, height: 64, borderRadius: 32 },
  name: { textAlign: 'center', lineHeight: 15, minHeight: 30 },
  car: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  carTop: { alignItems: 'center', gap: Spacing.three },
  carEmpty: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: C.border, borderStyle: 'dashed' },
  carPressed: { backgroundColor: C.surface },
  carIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  carName: { fontSize: 16, lineHeight: 21, color: C.text },
  carCta: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: Tap.min,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: Brand.gold500,
  },
  carCtaPressed: { backgroundColor: Brand.gold600 },
  carCtaText: { fontSize: 16, lineHeight: 20, color: C.onAccent },
  // A full tap target even when the word is short (« تغيير » is 23pt wide).
  changeBtn: { minHeight: Tap.min, minWidth: Tap.min, paddingHorizontal: Spacing.one, alignItems: 'center', justifyContent: 'center' },
  change: { textDecorationLine: 'underline' },
}));
