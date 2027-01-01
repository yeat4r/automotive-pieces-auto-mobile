import { Feather } from '@expo/vector-icons';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { catalogueApi, productsApi, type Family } from '@/api/catalogue';
import { Arrive, useArrival } from '@/components/arrive';
import { Clock } from '@/components/clock';
import { HeadLogo } from '@/components/head-logo';
import { BrandStrip } from '@/components/ui/brand-strip';
import { CareDueStrip } from '@/components/ui/care-due';
import { AdviceCard } from '@/components/ui/advice-card';
import { Dock, DOCK } from '@/components/ui/dock';
import { FAMILY_GROWS, FamilyName, NameGhost } from '@/components/ui/family-name';
import { Fold } from '@/components/ui/fold';
import { PartImage } from '@/components/ui/part-image';
import { PressScale } from '@/components/ui/press-scale';
import { PromoBanner } from '@/components/ui/promo-banner';
import { SearchHint } from '@/components/ui/search-hint';
import { SearchDocked } from '@/components/ui/search-launcher';
import { Ghost, Skeleton } from '@/components/ui/skeleton';
import { Glass, LIQUID_GLASS } from '@/components/ui/glass';
import { Text } from '@/components/ui/text';
import { ZoomFrom, ZoomLink } from '@/components/ui/zoom';
import { MakeLogo } from '@/components/ui/make-logo';
import { LiveOrderCard } from '@/components/ui/live-order-card';
import { MakeRail } from '@/components/ui/make-rail';
import { useVehicleLine } from '@/components/ui/vehicle-card';
import { Brand, familyFor, MaxContentWidth, Radius, Spacing, studioDisc, Tap } from '@/constants/theme';
import { useComing } from '@/hooks/use-coming';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { NavCar } from '@/illustrations/vehicle';
import { useI18n } from '@/i18n/provider';
import { sprung } from '@/lib/motion';
import { useTextScale } from '@/lib/text-size';
import { useGarage } from '@/store/garage';
import { COMING, launchClock } from '@/store/launch';
import { useOnboarding } from '@/store/onboarding';
import { unreadAnswers, useQuestions } from '@/store/questions';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useOpenSearch } from '@/hooks/use-open-search';
import { useSvgId } from '@/hooks/use-svg-id';
import { JobRail } from '@/components/ui/job-rail';
import { Rail } from '@/components/ui/rail';

/** The owner's photograph of the car on the evening road, and where the car is in it. */
const HOME_ROAD = require('@/assets/images/home-road.webp');
/** The same after dark, on black, its headlights on (scripts/make-night-photos.py). */
const HOME_NIGHT = require('@/assets/images/home-road-night.webp');
const HOME_LIGHTS = require('@/assets/images/home-road-lights.webp');
const ROAD = { w: 1672, h: 941, carX: 0.574, carY: 0.425 };

/** As the launch screen opens onto it: the road settles back, and the white sheet comes up from under the screen. */
const SETTLE = { duration: 1000, dampingRatio: 1 };
const RISE = { duration: 620, dampingRatio: 0.86 };

/**
 * Accueil — the reference's home, top to bottom, on the shop's data.
 *
 * The navy part is the owner's mock-up, to the letter (October 2026): the
 * shop's logo and the bell, the car in a white card, the owner's photograph
 * of the car on the evening road, "Votre voiture. Les bonnes pièces.", the
 * line under it, and the search with its gold arrow.
 *
 * On the white sheet: the order on its way while there is one, every family, most parts first, the car makes (a door
 * into the picker at each), the shop's own campaigns when it runs one, the
 * parts makers the shop carries, and "Besoin d'un conseil ?".
 *
 * The bell opens what the shop has said: new answers to questions when there
 * are some (its dot), the orders and their steps otherwise.
 *
 * It moves, and at rest it is the mock-up again. The photograph goes slower
 * than the page over it, so the road has depth; once the search has scrolled
 * away it comes back in a bar under the clock, with the bell. And when the
 * app opens, the launch screen becomes this page: its name lands on the logo,
 * the road settles back, the pieces of the navy part come up one by one and
 * the white sheet rises from under the screen, by one clock (store/launch).
 * What the shop has not answered yet has its room kept, and comes up into it;
 * what may not be there at all makes its room as it comes (ui/fold).
 */
export default function HomeScreen() {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const onboarded = useOnboarding((s) => s.done);
  const onboardingRead = useOnboarding((s) => s.hydrated);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const { width, height } = useWindowDimensions();
  const { t, rtl } = useI18n();
  const active = useGarage((s) => s.active);
  const vehicleLine = useVehicleLine();
  // The owner's photograph, sized so the car stands at the right of the
  // screen under the vehicle card, as in the owner's mock-up (October 2026).
  const column = Math.min(width, MaxContentWidth);
  const photoW = Math.round(Math.min(width * 1.76, 1500));
  const photoH = Math.round((photoW * ROAD.h) / ROAD.w);
  const photoSide = Math.round((width - column) / 2 + column * 0.48 - photoW * ROAD.carX);
  const photoTop = Math.round(insets.top + 128 - photoH * ROAD.carY);
  const narrow = column < 360;
  // Answers not read yet light the bell, and it opens them.
  const unread = useQuestions((s) => unreadAnswers(s.questions));

  // Light clock and battery over the night road; dark again on the white
  // screens. The tabs stay mounted, so this follows focus rather than mount.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const load = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(load);
  const come = useComing(families.status === 'loaded', 3);
  const fadeY = useSvgId('fadeY');

  const arrival = useArrival('home');
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const { refreshControl, gauge } = usePullRefresh(y, { top: insets.top, onPicture: true });
  const [heroH, setHeroH] = useState(insets.top + 440);
  const [docked, setDocked] = useState(false);
  // The road is further away than the words on it; pulled down, it comes closer.
  const far = useAnimatedStyle(() => ({
    transform: [
      { translateY: y.get() > 0 ? y.get() * 0.34 : y.get() * 0.5 },
      {
        scale:
          interpolate(y.get(), [-300, 0], [1.35, 1], { extrapolateLeft: Extrapolation.EXTEND, extrapolateRight: Extrapolation.CLAMP }) *
          (1.16 - 0.16 * sprung(launchClock.get() * COMING - 20, SETTLE)),
      },
    ],
  }));
  const under = Math.max(0, height - heroH + Spacing.six);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - sprung(launchClock.get() * COMING - 230, RISE)) * under }] }));

  // Every family, most parts first — a rail to browse, not four fixed tiles.
  const rail = useMemo<Family[]>(
    () => (families.status === 'loaded' ? [...families.data].sort((a, b) => b.productCount - a.productCount) : []),
    [families],
  );

  const { box: searchBox, open: openSearch } = useOpenSearch();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  // Wider with a larger text setting, by as much as the names grow.
  const cat = Math.round(84 * Math.min(useTextScale(), FAMILY_GROWS));

  // First launch: the welcome, once. Only from here — a link into the app
  // opens what it points at.
  if (onboardingRead && !onboarded) return <Redirect href="/bienvenue" />;

  return (
    <View style={styles.root}>
      {/* The clock is on the road, then on the bar that comes down over the page. */}
      {focused ? <Clock style={docked && !dark ? 'dark' : 'light'} /> : null}
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={refreshControl}>
        <View style={[styles.hero, { minHeight: insets.top + 380 }]} onLayout={(e) => setHeroH(Math.round(e.nativeEvent.layout.height))}>
          {/* The owner's photograph: the car on the evening road, its navy
              side behind the words. Mirrored for Arabic, where they start on
              the right. */}
          <Animated.View style={[StyleSheet.absoluteFill, far]} pointerEvents="none">
            <View
              style={[styles.photo, { top: photoTop, width: photoW, height: photoH }, rtl ? { right: photoSide, transform: [{ scaleX: -1 }] } : { left: photoSide }]}
            >
              <Image source={dark ? HOME_NIGHT : HOME_ROAD} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
              {dark ? <Image source={HOME_LIGHTS} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
              {/* Into the navy under the road, where the words and the search are. */}
              <Svg style={StyleSheet.absoluteFill} width={photoW} height={photoH}>
                <Defs>
                  <LinearGradient id={fadeY} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={C.deep} stopOpacity="0.55" />
                    <Stop offset="0.16" stopColor={C.deep} stopOpacity="0" />
                    <Stop offset="0.58" stopColor={C.deep} stopOpacity="0" />
                    <Stop offset="0.97" stopColor={C.deep} stopOpacity="1" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width={photoW} height={photoH} fill={`url(#${fadeY})`} />
              </Svg>
            </View>
          </Animated.View>

          <View style={[styles.column, { paddingTop: insets.top + Spacing.two }]}>
            <View style={[styles.topRow, row]}>
              <HeadLogo width={168} height={30} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('home.bell')}
                onPress={() => router.push(unread ? '/compte/questions' : '/compte/commandes')}
                hitSlop={6}
                style={({ pressed }) => [styles.bell, pressed && styles.bellPressed]}
                testID="home-bell"
              >
                <Feather name="bell" size={23} color={Brand.white} />
                {unread ? <View style={[styles.bellDot, rtl ? { left: 9 } : { right: 9 }]} /> : null}
              </Pressable>
            </View>

            {/* The car every result is judged against, and the way to change it. */}
            <Arrive by={arrival} order={1.8} fade={!LIQUID_GLASS}>
              <Glass tone="bright" style={styles.card}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={active ? `${t('look.forVehicle', { car: `${active.makeName} ${active.modelName}` })}, ${t('home.change')}` : t('look.noVehicleLine')}
                  onPress={() => (active ? router.navigate('/garage') : router.push('/garage/ajouter'))}
                  style={({ pressed }) => [styles.carRow, row, pressed && styles.cardPressed]}
                  testID="home-vehicle"
                >
                  {active ? (
                    <MakeLogo name={active.makeName} slug={active.makeSlug} size={38} lifted={false} />
                  ) : (
                    <View style={styles.vehicleIcon}>
                      <NavCar size={18} color={C.text} />
                    </View>
                  )}
                  <View style={[styles.flex, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
                    <Text grow={1.35} numberOfLines={1} style={[styles.vehicleName, { fontFamily: familyFor('bodySemi', rtl) }]}>
                      {active ? `${active.makeName} ${active.modelName}` : t('look.noVehicleLine')}
                    </Text>
                    {active ? (
                      <Text numberOfLines={1} style={[styles.vehicleSub, { fontFamily: familyFor('body', rtl) }]}>
                        {vehicleLine(active)}
                      </Text>
                    ) : null}
                  </View>
                  <View style={[styles.vehicleAction, row]}>
                    <Text grow={1.35} style={[styles.vehicleActionText, { fontFamily: familyFor('bodySemi', rtl) }]}>{active ? t('home.change') : t('home.choose')}</Text>
                    <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={18} color={C.text} />
                  </View>
                </Pressable>
              </Glass>
            </Arrive>

            {/* The words, on the road under the car. */}
            <View style={{ height: narrow ? 64 : 92 }} />
            <Arrive by={arrival} order={2.5}>
              <Text style={[styles.title, narrow && styles.titleNarrow, { fontFamily: familyFor('hero', rtl), textAlign: rtl ? 'right' : 'left' }]}>
                {`${t('home.title1')}\n${t('home.title2')}`}
              </Text>
            </Arrive>
            <Arrive by={arrival} order={3.1}>
              <Text style={[styles.tagline, { fontFamily: familyFor('body', rtl), textAlign: rtl ? 'right' : 'left', alignSelf: rtl ? 'flex-end' : 'flex-start' }]}>
                {t('home.tagline')}
              </Text>
            </Arrive>

            {/* The search, white, its gold arrow at the end. */}
            <Arrive by={arrival} order={3.7} fade={!LIQUID_GLASS}>
              <Glass tone="bright" style={styles.search}>
                <Pressable
                  accessibilityRole="search"
                  accessibilityLabel={t('home.searchA11y')}
                  onPress={openSearch}
                  style={({ pressed }) => [styles.searchRow, row, pressed && styles.cardPressed]}
                >
                  <View ref={searchBox} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="none" />
                  <Feather name="search" size={20} color={C.text} />
                  <SearchHint rest={t('home.searchHint')} grow={1.35} style={[styles.searchText, { fontFamily: familyFor('body', rtl), textAlign: rtl ? 'right' : 'left' }]} />
                  <View style={styles.searchGo}>
                    <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={18} color={C.onAccent} />
                  </View>
                </Pressable>
              </Glass>
            </Arrive>
          </View>
        </View>

        {/* The white sheet, pulled up over the road. */}
        <Animated.View style={[styles.sheet, { paddingBottom: tabBarSpace }, rise]}>
          {/* The order on its way, first while there is one. */}
          <LiveOrderCard />

          <Fold open={families.status !== 'failed'}>
            <View style={styles.column}>
              <View style={[styles.sectionHead, row]}>
                <Text style={[styles.sectionTitle, { fontFamily: familyFor('heading', rtl) }]}>{t('look.browse')}</Text>
                <Pressable accessibilityRole="button" onPress={() => router.navigate('/catalogue')} hitSlop={8} style={[styles.seeAll, row]}>
                  <Text variant="hint" tone={C.text}>
                    {t('catalog.seeAll')}
                  </Text>
                  <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={14} color={C.text} />
                </Pressable>
              </View>
            </View>
            <Rail contentContainerStyle={[styles.rail, row]}>
              {families.status === 'loading' ? (
                <Ghost leaves style={[styles.ghosts, row]}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <View key={i} style={[styles.cat, { width: cat }]}>
                      <Skeleton style={styles.catSkeleton} />
                      <NameGhost />
                    </View>
                  ))}
                </Ghost>
              ) : (
                rail.map((f, i) => (
                  <Arrive key={f.id} by={come} order={Math.min(i, 5) * 0.5} rise={44}>
                    <ZoomLink href={{ pathname: '/famille/[family]', params: { family: f.slug, familyName: f.name } }}>
                      <PressScale
                        accessibilityRole="button"
                        accessibilityLabel={`${f.name}, ${t('catalog.partCount', { n: f.productCount })}`}
                        onPressIn={() => productsApi.prefetchFamily(f.slug, active?.engineId)}
                        style={[styles.cat, { width: cat }]}
                        scaleTo={0.94}
                      >
                        <ZoomFrom style={styles.catDisc}>
                          <PartImage slug={f.slug} imageUrl={f.imageUrl} size={f.imageUrl ? 72 : 50} label={f.name} fit="cover" />
                        </ZoomFrom>
                        <FamilyName name={f.name} room={cat} style={styles.catName} />
                      </PressScale>
                    </ZoomLink>
                  </Arrive>
                ))
              )}
            </Rail>
          </Fold>

          {/* The way in for whoever knows the work and not the parts. */}
          <JobRail />

          {/* The car makes, each a door into the picker at that make. */}
          <MakeRail />

          {/* What the owner's own dates say is coming up for the main car. */}
          <CareDueStrip />

          {/* The shop's real campaigns, when it is running one. */}
          <PromoBanner />

          <BrandStrip style={styles.block} />

          {/* Always there: the photo goes to the shop's inbox (/demande). */}
          <View style={[styles.column, styles.adviceWrap]}>
            <AdviceCard />
          </View>
        </Animated.View>
      </Animated.ScrollView>
      {gauge}

      {/* The search and the bell again, once theirs have gone up under the clock. */}
      <Dock y={y} at={heroH - insets.top - DOCK - Spacing.four} onDocked={setDocked}>
        <View style={[row, styles.dock]}>
          <SearchDocked />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.bell')}
            onPress={() => router.push(unread ? '/compte/questions' : '/compte/commandes')}
            style={({ pressed }) => [styles.bell, pressed && { backgroundColor: C.surface }]}
          >
            <Feather name="bell" size={22} color={C.text} />
            {unread ? <View style={[styles.bellDot, { borderColor: C.background }, rtl ? { left: 9 } : { right: 9 }]} /> : null}
          </Pressable>
        </View>
      </Dock>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.deep },
  flex: { flex: 1, minWidth: 0 },
  hero: { overflow: 'hidden', backgroundColor: C.deep },
  photo: { position: 'absolute' },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  topRow: { alignItems: 'center', justifyContent: 'space-between', minHeight: Tap.min },
  bell: { width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center' },
  bellPressed: { backgroundColor: 'rgba(255,255,255,0.14)' },
  bellDot: { position: 'absolute', top: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: Brand.gold500, borderWidth: 1.5, borderColor: C.deep },
  // White cards over the photograph (bright liquid glass on iOS 26).
  card: { marginTop: Spacing.three, borderRadius: Radius.tile, overflow: 'hidden' },
  cardPressed: { backgroundColor: C.surface },
  carRow: { alignItems: 'center', gap: 12, minHeight: 62, paddingHorizontal: 14 },
  vehicleIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  vehicleName: { fontSize: 15, lineHeight: 20, color: C.text },
  vehicleSub: { fontSize: 13, lineHeight: 17, color: C.textMuted },
  vehicleAction: { alignItems: 'center', gap: 2 },
  vehicleActionText: { fontSize: 14, lineHeight: 18, color: C.text },
  title: { fontSize: 31, lineHeight: 36, letterSpacing: -0.5, color: Brand.white },
  titleNarrow: { fontSize: 26, lineHeight: 31 },
  tagline: { marginTop: Spacing.two, maxWidth: 300, fontSize: 14, lineHeight: 20, color: Brand.white },
  search: { marginTop: 20, marginBottom: Spacing.four + 4, borderRadius: Radius.tile, overflow: 'hidden' },
  searchRow: { alignItems: 'center', gap: Spacing.two, minHeight: 54, paddingLeft: 14, paddingRight: 9 },
  searchText: { fontSize: 13, lineHeight: 18, color: C.textMuted },
  searchGo: { width: 38, height: 38, borderRadius: 19, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
  // The white sheet runs to the bottom of the content, so a short page never
  // shows the navy root beneath it.
  scroll: { flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    marginTop: -Spacing.two,
    backgroundColor: C.background,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: Spacing.four,
    minHeight: 420,
  },
  sectionHead: { alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  sectionTitle: { flexShrink: 1, fontSize: 20, lineHeight: 26, color: C.text },
  seeAll: { alignItems: 'center', gap: 4, minHeight: Tap.min },
  // The first disc stands under the title's first letter: 6 is the room a disc has inside its cell.
  rail: { gap: Spacing.two, paddingHorizontal: Spacing.three - 6, paddingTop: Spacing.two, paddingBottom: Spacing.one },
  ghosts: { gap: Spacing.two },
  cat: { width: 84, alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radius.tile },
  catPressed: { backgroundColor: C.surface },
  catDisc: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
    ...studioDisc(C),
    alignItems: 'center',
    justifyContent: 'center',
    ...Elevation.resting,
  },
  catSkeleton: { width: 72, height: 72, borderRadius: 36 },
  catName: { textAlign: 'center' },
  dock: { alignItems: 'center', gap: Spacing.one },
  adviceWrap: { marginTop: Spacing.four },
  block: { paddingTop: Spacing.four },
}));
