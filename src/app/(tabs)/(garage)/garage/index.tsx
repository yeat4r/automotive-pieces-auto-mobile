import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { TabScroll } from '@/components/tab-scroll';
import { CarePanel } from '@/components/ui/care-panel';
import { initials, MakeLogo, MarkGlyph } from '@/components/ui/make-logo';
import { MakeRail } from '@/components/ui/make-rail';
import { MileageSheet } from '@/components/ui/mileage-sheet';
import { PressScale } from '@/components/ui/press-scale';
import { Rail } from '@/components/ui/rail';
import { Text } from '@/components/ui/text';
import { Brand, familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useSvgId } from '@/hooks/use-svg-id';
import { useI18n } from '@/i18n/provider';
import { useTextScale } from '@/lib/text-size';
import { MAKE_MARKS, markKey } from '@/illustrations/marques';
import { NavCar } from '@/illustrations/vehicle';
import { formatDate, ltr, yearSpan } from '@/lib/format';
import { oldReading } from '@/lib/widget-faces';
import { useGarage, type SavedVehicle } from '@/store/garage';
import { useVehicleCare } from '@/store/vehicle-care';

/** The owner's photograph of the evening road; the card shows its mountains, not the car in it. */
const ROAD = require('@/assets/images/garage-road.webp');
const HILLS = require('@/assets/images/garage-road-hills-night.webp');
const ROAD_RATIO = 1672 / 941;

/**
 * Mon garage — the customer's car, the way the owner's references show a
 * thing worth having (October 2026): a dark card that is the car, its
 * facts large on the evening road and one gold action; three tiles for what
 * a customer does next; the car's dashboard; then the other cars, side by
 * side.
 *
 * The road is the owner's photograph, framed on its mountains and lake: the
 * car in it is not the customer's, and the card never shows a car that is
 * not theirs. The make's own mark stands in for it, large and faded. Only
 * what the garage knows is written — the engine, the years when the shop
 * recorded them, the mileage when the owner gave it.
 */
export default function GarageScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const { t, rtl, locale } = useI18n();
  const stacked = useTextScale() > STACK_AT;
  const vehicles = useGarage((s) => s.vehicles);
  const active = useGarage((s) => s.active);
  const hydrated = useGarage((s) => s.hydrated);
  const setActive = useGarage((s) => s.setActive);
  const isFull = useGarage((s) => s.isFull);
  const care = useVehicleCare((s) => (active ? s.byEngine[active.engineId] : undefined));
  const [asking, setAsking] = useState(false);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  if (!hydrated) return <View style={styles.root} />;

  if (!active) return <EmptyGarage />;

  const others = vehicles.filter((v) => v.engineId !== active.engineId);
  const full = isFull();

  return (
    <TabScroll title={t('garage.title')} contentContainerStyle={styles.scroll}>
      <View style={styles.column}>
        <Hero vehicle={active} mileage={care?.mileageKm} onMileage={() => setAsking(true)} />

        {/* What a customer does next, as the references' three tiles. */}
        <View style={[stacked ? null : row, styles.tiles]}>
          <Tile
            icon="tool"
            label={t('garage.tileInfo')}
            onPress={() => router.push({ pathname: '/garage/vehicule/[engine]', params: { engine: active.engineId } })}
            testID="garage-tile-info"
          />
          <Tile
            icon="layers"
            label={t('look.myVehiclesTitle')}
            said={t('look.garageCount', { n: vehicles.length })}
            count={vehicles.length}
            onPress={() => router.push('/garage/vehicules')}
            testID="garage-tile-list"
          />
          <Tile icon="plus" accent label={t('look.bento.add')} disabled={full} onPress={() => router.push('/garage/ajouter')} testID="garage-tile-add" />
        </View>

        {/* What is left before the oil, the inspection and the insurance — the owner's own numbers. */}
        <Text style={[styles.section, styles.dashboard, { textAlign: rtl ? 'right' : 'left', fontFamily: familyFor('heading', rtl) }]}>{t('car.upkeep')}</Text>
        <CarePanel care={care} onPress={() => router.push({ pathname: '/garage/vehicule/[engine]', params: { engine: active.engineId } })} />
        {/* The oil is counted from a mileage: once that has aged, say of when, and the way to renew it. */}
        {care?.mileageAt && oldReading(care) ? (
          <Pressable accessibilityRole="button" onPress={() => setAsking(true)} style={({ pressed }) => [styles.old, row, pressed && { backgroundColor: C.surfacePressed }]} testID="garage-old-reading">
            <Text variant="hint" style={[styles.flex, { textAlign: rtl ? 'right' : 'left' }]}>
              {t('car.oldReading', { date: formatDate(care.mileageAt, locale) })}
            </Text>
            <Text variant="hint" tone={C.text} style={{ fontFamily: familyFor('bodySemi', rtl) }}>
              {t('car.update')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <MileageSheet engineId={active.engineId} visible={asking} onClose={() => setAsking(false)} />

      {others.length ? (
        <>
          <View style={[styles.column, row, styles.sectionHead]}>
            <Text style={[styles.section, { textAlign: rtl ? 'right' : 'left', fontFamily: familyFor('heading', rtl) }]}>{t('garage.others')}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push('/garage/vehicules')} hitSlop={8} style={[styles.seeAll, row]}>
              <Text variant="hint" tone={C.text}>
                {t('catalog.seeAll')}
              </Text>
              <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={14} color={C.text} />
            </Pressable>
          </View>
          <Rail contentContainerStyle={[styles.rail, row]}>
            {others.map((v) => (
              <OtherCard key={v.engineId} vehicle={v} onMakePrincipal={() => setActive(v.engineId)} />
            ))}
          </Rail>
        </>
      ) : null}

      {full ? (
        <Text variant="hint" style={[styles.centred, styles.fullNote]}>
          {t('garage.full')}
        </Text>
      ) : null}
    </TabScroll>
  );
}

/** From this text setting on, what stands side by side stands one under the other. */
const STACK_AT = 1.2;

const HERO = 318;

/**
 * The card's ground: the owner's photograph 2.6 times the card's width, its
 * mountains and lake in the card, the car just past its far edge — and the
 * navy over it where the words are. By night the same hills under a moon, on
 * black.
 */
function EveningRoad({ width }: { width: number }) {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const shade = useSvgId('garageShade');
  const floor = useSvgId('garageFloor');
  const photoW = width * 2.6;
  const photoH = photoW / ROAD_RATIO;
  return (
    <>
      <Image
        source={dark ? HILLS : ROAD}
        style={[styles.photo, { width: photoW, height: photoH, top: -photoH * 0.2 }, rtl ? { right: -photoW * 0.17, transform: [{ scaleX: -1 }] } : { left: -photoW * 0.17 }]}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      <Svg style={StyleSheet.absoluteFill} width={width} height={HERO} pointerEvents="none">
        <Defs>
          <LinearGradient id={shade} x1={rtl ? '1' : '0'} y1="0" x2={rtl ? '0' : '1'} y2="0">
            <Stop offset="0" stopColor={C.deep} stopOpacity="0.85" />
            <Stop offset="0.5" stopColor={C.deep} stopOpacity="0.35" />
            <Stop offset="1" stopColor={C.deep} stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id={floor} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.45" stopColor={C.deep} stopOpacity="0" />
            <Stop offset="1" stopColor={C.deep} stopOpacity="0.9" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={HERO} fill={`url(#${shade})`} />
        <Rect x={0} y={0} width={width} height={HERO} fill={`url(#${floor})`} />
      </Svg>
    </>
  );
}

/**
 * The garage before there is a car in it: the same card on the same road,
 * with the place kept for it, and the three ways of filling it — the picker,
 * the VIN on the carte grise, or straight in at the make.
 */
function EmptyGarage() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const [width, setWidth] = useState(0);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <TabScroll title={t('garage.title')} contentContainerStyle={styles.scroll}>
      <View style={styles.column}>
        <View style={styles.heroWrap} testID="garage-empty">
          <View style={[styles.hero, { minHeight: HERO }]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
            {width ? <EveningRoad width={width} /> : null}
            <View style={[styles.place, rtl ? { left: 20 } : { right: 20 }]} pointerEvents="none">
              <NavCar size={64} color={Brand.white} weight={1} />
            </View>
            <View style={styles.flex} />
            <Text style={[styles.name, align, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('garage.emptyTitle')}</Text>
            <Text style={[styles.emptyWhy, align, { fontFamily: familyFor('body', rtl) }]}>{t('garage.emptyWhy')}</Text>
            <View style={[styles.actions, row]}>
              <PressScale accessibilityRole="button" onPress={() => router.push('/garage/ajouter')} style={[styles.cta, row]} pressedStyle={{ backgroundColor: Brand.gold600 }} testID="garage-choose">
                <Feather name="plus" size={18} color={C.onAccent} />
                <Text grow={1.35} style={[styles.ctaText, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
                  {t('home.chooseCar')}
                </Text>
              </PressScale>
            </View>
          </View>
        </View>
        <PressScale accessibilityRole="button" onPress={() => router.push('/garage/vin')} style={[styles.vin, row]} pressedStyle={{ backgroundColor: C.surfacePressed }} scaleTo={0.98}>
          <View style={styles.tileIcon}>
            <Feather name="credit-card" size={18} color={C.text} />
          </View>
          <Text style={[styles.vinLabel, styles.flex, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('look.scanCard')}</Text>
          <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={20} color={C.textMuted} />
        </PressScale>
      </View>
      <View style={styles.makes}>
        <MakeRail />
      </View>
    </TabScroll>
  );
}

/**
 * The car: a dark card on the owner's evening road, the make's badge and
 * "MON VÉHICULE" across the top, the make's mark large and faded at the
 * far side, the name large, the facts the garage holds as labelled fields,
 * and the gold "Pièces compatibles" with the details beside it.
 */
function Hero({ vehicle, mileage, onMileage }: { vehicle: SavedVehicle; mileage?: number; onMileage: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const router = useRouter();
  const [width, setWidth] = useState(0);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const years = yearSpan(vehicle.yearFrom ?? null, vehicle.yearTo ?? null, t);
  const mark = MAKE_MARKS[markKey(vehicle.makeSlug)] ?? MAKE_MARKS[markKey(vehicle.makeName)];
  const km =
    mileage != null
      ? `${new Intl.NumberFormat(locale === 'ar' ? 'ar-TN-u-nu-latn' : locale === 'en' ? 'en-GB' : 'fr-FR').format(mileage)} km`
      : null;

  return (
    <View style={styles.heroWrap} testID="garage-hero">
      <View style={[styles.hero, { minHeight: HERO }]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width ? <EveningRoad width={width} /> : null}

        {/* The make, large and faded, where the car would stand. */}
        <View style={[styles.watermark, rtl ? { left: -30 } : { right: -30 }]} pointerEvents="none">
          {mark ? (
            <MarkGlyph mark={mark} size={176} color={Brand.white} />
          ) : (
            <Text style={[styles.watermarkText, { fontFamily: familyFor('headingStrong', false) }]}>{initials(vehicle.makeName)}</Text>
          )}
        </View>

        <View style={[styles.heroHead, row]}>
          <MakeLogo name={vehicle.makeName} slug={vehicle.makeSlug} size={44} lifted={false} />
          <Text style={[styles.kicker, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
            {t('account.myVehicle')}
          </Text>
          <View style={styles.flex} />
          <View style={[styles.tag, row]}>
            <Feather name="star" size={11} color={Brand.navy950} />
            <Text style={[styles.tagText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('look.principalShort')}</Text>
          </View>
        </View>

        <View style={styles.flex} />

        <Text style={[styles.name, align, { fontFamily: familyFor('headingStrong', rtl) }]} numberOfLines={2}>
          {vehicle.makeName} {vehicle.modelName}
        </Text>

        <View style={[styles.fields, row]}>
          <Field label={t('picker.stepEngine')} value={ltr(vehicle.engineName)} />
          {years ? <Field label={t('look.fieldYears')} value={`⁦${years}⁩`} /> : null}
          {km ? <Field label={t('garage.mileage')} value={ltr(km)} onPress={onMileage} /> : null}
        </View>

        <View style={[styles.actions, row]}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/pieces-compatibles', params: { engine: vehicle.engineId } })}
            style={[styles.cta, row]}
            pressedStyle={{ backgroundColor: Brand.gold600 }}
            testID="garage-parts"
          >
            <Feather name="check-circle" size={18} color={C.onAccent} />
            <Text grow={1.35} style={[styles.ctaText, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
              {t('look.bento.parts')}
            </Text>
          </PressScale>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={t('look.bento.info')}
            onPress={() => router.push({ pathname: '/garage/vehicule/[engine]', params: { engine: vehicle.engineId } })}
            style={styles.info}
            pressedStyle={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
          >
            <Feather name="info" size={20} color={Brand.white} />
          </PressScale>
        </View>
      </View>
    </View>
  );
}

/** A labelled fact on the card. One that is the owner's to change is a button, with its pencil. */
function Field({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const { t } = useI18n();
  const facts = (
    <>
      <Text style={[styles.fieldLabel, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.fieldValue, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={1}>
        {value}
        {onPress ? '  ' : ''}
        {onPress ? <Feather name="edit-2" size={13} color={Brand.white} /> : null}
      </Text>
    </>
  );
  const place = { alignItems: rtl ? ('flex-end' as const) : ('flex-start' as const) };
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}, ${t('car.update')}`} onPress={onPress} style={({ pressed }) => [styles.field, styles.fieldTap, place, pressed && { opacity: 0.7 }]} testID="garage-mileage">
      {facts}
    </Pressable>
  ) : (
    <View style={[styles.field, place]}>{facts}</View>
  );
}

/** One of the three tiles: its icon at the top, with a figure across from it, and its words at the foot. */
function Tile({
  icon,
  label,
  said,
  count,
  accent = false,
  disabled = false,
  onPress,
  testID,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  /** The figure in words, for a screen reader. */
  said?: string;
  count?: number;
  accent?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const stacked = useTextScale() > STACK_AT;
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={said ? `${label}, ${said}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.tile, disabled && styles.disabled, stacked ? [styles.tileFlat, { flexDirection: rtl ? 'row-reverse' : 'row' }] : { alignItems: rtl ? 'flex-end' : 'flex-start' }]}
      pressedStyle={styles.tilePressed}
      scaleTo={0.96}
      testID={testID}
    >
      <View style={[styles.tileTop, stacked && styles.tileTopFlat, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <View style={[styles.tileIcon, accent && styles.tileIconAccent]}>
          <Feather name={icon} size={18} color={accent ? C.onAccent : C.text} />
        </View>
        {count ? <Text style={[styles.tileCount, { fontFamily: familyFor('headingStrong', rtl) }]}>{count}</Text> : null}
      </View>
      <Text style={[styles.tileLabel, stacked && styles.tileLabelFlat, align, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={2}>
        {label}
      </Text>
    </PressScale>
  );
}

/** Another car in the garage: its badge and name, its details on a tap, and the way to make it the main one. */
function OtherCard({ vehicle, onMakePrincipal }: { vehicle: SavedVehicle; onMakePrincipal: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const mark = MAKE_MARKS[markKey(vehicle.makeSlug)] ?? MAKE_MARKS[markKey(vehicle.makeName)];
  return (
    <View style={styles.other} testID="garage-other">
      <View style={[styles.otherMark, rtl ? { left: -18 } : { right: -18 }]} pointerEvents="none">
        {mark ? <MarkGlyph mark={mark} size={96} color={C.mark} /> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${vehicle.makeName} ${vehicle.modelName}, ${vehicle.engineName}`}
        onPress={() => router.push({ pathname: '/garage/vehicule/[engine]', params: { engine: vehicle.engineId } })}
        style={({ pressed }) => [styles.otherBody, pressed && { opacity: 0.8 }]}
      >
        <MakeLogo name={vehicle.makeName} slug={vehicle.makeSlug} size={36} lifted={false} />
        <Text style={[styles.otherName, align, { fontFamily: familyFor('headingStrong', rtl) }]} numberOfLines={2}>
          {vehicle.makeName} {vehicle.modelName}
        </Text>
        <Text style={[styles.otherEngine, align, { fontFamily: familyFor('body', rtl) }]} numberOfLines={1}>
          {ltr(vehicle.engineName)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={onMakePrincipal}
        style={({ pressed }) => [styles.otherMake, row, pressed && { opacity: 0.7 }, { alignSelf: rtl ? 'flex-end' : 'flex-start' }]}
      >
        <Feather name="star" size={13} color={C.text} />
        <Text style={[styles.otherMakeText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('look.setPrincipal')}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingTop: Spacing.two, gap: Spacing.four },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, gap: Spacing.three },
  flex: { flex: 1, minWidth: 0 },
  // Where the car will be: a dashed place kept for it.
  place: { position: 'absolute', top: 22, width: 108, height: 84, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.42)', alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  emptyWhy: { fontSize: 15, lineHeight: 21, color: C.onDarkMuted, marginTop: 4 },
  vin: { alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  vinLabel: { fontSize: 15, lineHeight: 20, color: C.text },
  // The rail brings its own air above it.
  makes: { marginTop: -Spacing.four },
  old: { alignItems: 'center', gap: Spacing.two, minHeight: Tap.min, paddingHorizontal: Spacing.three, borderRadius: Radius.tile, backgroundColor: C.card, ...Elevation.resting },
  centred: { textAlign: 'center' },
  fullNote: { paddingHorizontal: Spacing.three },

  heroWrap: { borderRadius: 28, ...Elevation.lifted },
  hero: {
    borderRadius: 28,
    overflow: 'hidden',
    padding: Spacing.four - 4,
    paddingBottom: Spacing.four - 4,
    backgroundColor: C.deep,
  },
  photo: { position: 'absolute' },
  watermark: { position: 'absolute', top: 54, opacity: 0.07 },
  watermarkText: { width: 176, fontSize: 116, lineHeight: 176, textAlign: 'center', color: Brand.white },
  heroHead: { alignItems: 'center', gap: Spacing.two },
  kicker: { fontSize: 12, lineHeight: 16, letterSpacing: 1.6, color: C.onDarkMuted, textTransform: 'uppercase', flexShrink: 1 },
  tag: { alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radius.pill, backgroundColor: Brand.gold500 },
  tagText: { fontSize: 11, lineHeight: 15, color: Brand.navy950 },
  name: { fontSize: 30, lineHeight: 35, letterSpacing: -0.4, color: Brand.white, marginTop: Spacing.three },
  fields: { gap: Spacing.four, flexWrap: 'wrap', marginTop: Spacing.two },
  field: { gap: 2 },
  // 44 to the finger, in the same place to the eye.
  fieldTap: { minHeight: 48, paddingVertical: 6, marginVertical: -6 },
  fieldLabel: { fontSize: 10, lineHeight: 13, letterSpacing: 1.4, color: C.onDarkMuted, textTransform: 'uppercase' },
  fieldValue: { fontSize: 16, lineHeight: 21, color: Brand.white },
  actions: { alignItems: 'center', gap: Spacing.two, marginTop: Spacing.three + 2 },
  cta: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: Tap.primary + 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    backgroundColor: Brand.gold500,
  },
  ctaText: { fontSize: 16, color: C.onAccent },
  info: {
    width: Tap.primary + 4,
    height: Tap.primary + 4,
    borderRadius: (Tap.primary + 4) / 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  tiles: { gap: Spacing.two + 2 },
  tile: {
    flex: 1,
    minHeight: 118,
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 22,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  tilePressed: { backgroundColor: C.surfacePressed },
  // With a larger text setting: a row, because a third of the screen does not hold "véhicules".
  tileFlat: { flex: undefined, minHeight: 60, alignItems: 'center', justifyContent: 'flex-start', gap: 12 },
  tileTopFlat: { alignSelf: 'center', gap: 12 },
  tileLabelFlat: { flex: 1, alignSelf: 'center' },
  tileIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  tileIconAccent: { backgroundColor: Brand.gold500 },
  tileTop: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-between' },
  tileCount: { fontSize: 20, lineHeight: 26, color: C.text },
  tileLabel: { alignSelf: 'stretch', fontSize: 13, lineHeight: 17, color: C.text },
  disabled: { opacity: 0.45 },

  sectionHead: { alignItems: 'center', justifyContent: 'space-between', marginBottom: -Spacing.two },
  section: { fontSize: 19, lineHeight: 25, color: C.text },
  dashboard: { marginTop: Spacing.two, marginBottom: -Spacing.one },
  seeAll: { alignItems: 'center', gap: 4, minHeight: Tap.min },
  rail: { gap: Spacing.two + 4, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  other: {
    width: 208,
    minHeight: 196,
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  otherMark: { position: 'absolute', top: -14, opacity: 0.07 },
  otherBody: { gap: Spacing.two },
  otherName: { fontSize: 17, lineHeight: 22, color: C.text },
  otherEngine: { fontSize: 13, lineHeight: 17, color: C.textMuted },
  otherMake: { alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: Radius.pill, backgroundColor: C.surface },
  otherMakeText: { fontSize: 13, lineHeight: 17, color: C.text },
}));
