import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { TabScroll } from '@/components/tab-scroll';
import { Arriving } from '@/components/ui/arriving';
import { BADGE_AT, CarCard, EveningCard, skyOver } from '@/components/ui/car-card';
import { CarePanel } from '@/components/ui/care-panel';
import { CarPager, PEEK } from '@/components/ui/car-pager';
import { JobRail } from '@/components/ui/job-rail';
import { MakeRail } from '@/components/ui/make-rail';
import { MileageSheet } from '@/components/ui/mileage-sheet';
import { PressScale } from '@/components/ui/press-scale';
import { Text } from '@/components/ui/text';
import { Brand, familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { NavCar } from '@/illustrations/vehicle';
import { formatDate } from '@/lib/format';
import { oldReading } from '@/lib/widget-faces';
import { useGarage, type SavedVehicle } from '@/store/garage';
import { useVehicleCare } from '@/store/vehicle-care';

/**
 * Mon garage — the customer's car, and what it is waiting for.
 *
 * The car first, on a card of the evening sky (ui/car-card), with its gold
 * way to the parts that fit it. Then its dashboard, each dial a button on its
 * own numbers; then what can be done to it, each job with the parts the shop
 * has confirmed for this car. A second car is a second card beside the first,
 * and everything under them speaks of the one in front.
 *
 * Only what the garage knows is written — the engine, the years when the shop
 * recorded them, the mileage when the owner gave it.
 */
export default function GarageScreen() {
  const styles = useStyles();
  const active = useGarage((s) => s.active);
  const hydrated = useGarage((s) => s.hydrated);
  if (!hydrated) return <View style={styles.root} />;
  return active ? <Garage active={active} /> : <EmptyGarage />;
}

/** One card's width: the page's column, less the edge of the next car's when there is one. */
function useCardWidth(several = false) {
  const { width } = useWindowDimensions();
  return Math.min(width, MaxContentWidth) - Spacing.three * 2 - (several ? PEEK : 0);
}

function Garage({ active }: { active: SavedVehicle }) {
  const { C } = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const { t, rtl, locale } = useI18n();
  const vehicles = useGarage((s) => s.vehicles);
  const full = useGarage((s) => s.isFull)();
  const byEngine = useVehicleCare((s) => s.byEngine);
  const several = vehicles.length > 1;
  const width = useCardWidth(several);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const title = [styles.section, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? ('right' as const) : ('left' as const) }];

  // The main car is in front until another is brought there, and again when the main car changes.
  const mainAt = Math.max(0, vehicles.findIndex((v) => v.engineId === active.engineId));
  const [front, setFront] = useState({ at: mainAt, main: active.engineId });
  if (front.main !== active.engineId) setFront({ at: mainAt, main: active.engineId });
  const car = vehicles[front.at] ?? active;
  const care = byEngine[car.engineId];
  const [asking, setAsking] = useState<string | null>(null);

  const card = (v: SavedVehicle) => (
    <Arriving key={v.engineId} engineId={v.engineId} badge={BADGE_AT}>
      <CarCard vehicle={v} width={width} main={v.engineId === active.engineId} several={several} mileage={byEngine[v.engineId]?.mileageKm} onMileage={() => setAsking(v.engineId)} />
    </Arriving>
  );

  return (
    <TabScroll
      title={t('garage.title')}
      action={
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={t('garage.add')}
          accessibilityState={{ disabled: full }}
          disabled={full}
          onPress={() => router.push('/garage/ajouter')}
          style={[styles.add, full && styles.disabled]}
          pressedStyle={styles.pressed}
          scaleTo={0.92}
          testID="garage-add"
        >
          <Feather name="plus" size={22} color={C.text} />
        </PressScale>
      }
      contentContainerStyle={styles.scroll}
    >
      {several ? (
        <CarPager vehicles={vehicles} front={front.at} onFront={(at) => setFront({ at, main: active.engineId })} width={width} render={card} />
      ) : (
        <View style={styles.column}>{card(active)}</View>
      )}

      {/* What is left before the oil, the inspection and the insurance — the owner's own numbers. */}
      <View style={[styles.column, styles.block]}>
        <Text style={title}>{t('car.upkeep')}</Text>
        <CarePanel key={car.engineId} vehicle={car} care={care} />
        {/* The oil is counted from a mileage: once that has aged, say of when, and the way to renew it. */}
        {care?.mileageAt && oldReading(care) ? (
          <Pressable accessibilityRole="button" onPress={() => setAsking(car.engineId)} style={({ pressed }) => [styles.old, row, pressed && styles.pressed]} testID="garage-old-reading">
            <Text variant="hint" style={[styles.flex, { textAlign: rtl ? 'right' : 'left' }]}>
              {t('car.oldReading', { date: formatDate(care.mileageAt, locale) })}
            </Text>
            <Text variant="hint" tone={C.text} style={{ fontFamily: familyFor('bodySemi', rtl) }}>
              {t('car.update')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <MileageSheet engineId={asking ?? car.engineId} visible={asking !== null} onClose={() => setAsking(null)} />

      {/* Counted for the main car, which is the one the parts are judged against. */}
      {car.engineId === active.engineId ? (
        <View style={styles.jobs}>
          <JobRail />
        </View>
      ) : null}

      {full ? (
        <Text variant="hint" style={styles.full}>
          {t('garage.full')}
        </Text>
      ) : null}
    </TabScroll>
  );
}

/**
 * The garage before there is a car in it: the same evening, with the place
 * kept for it, and the three ways of filling it — the picker, the VIN on the
 * carte grise, or straight in at the make.
 */
function EmptyGarage() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const width = useCardWidth();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <TabScroll title={t('garage.title')} contentContainerStyle={styles.scroll}>
      <View style={styles.column}>
        <EveningCard width={width} testID="garage-empty">
          <View style={[styles.place, { marginBottom: Math.max(Spacing.two, skyOver(width) - 92) }, rtl ? { alignSelf: 'flex-end' } : null]} pointerEvents="none">
            <NavCar size={52} color={Brand.white} weight={1} />
          </View>
          <Text style={[styles.emptyTitle, align, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('garage.emptyTitle')}</Text>
          <Text style={[styles.emptyWhy, align, { fontFamily: familyFor('body', rtl) }]}>{t('garage.emptyWhy')}</Text>
          <PressScale accessibilityRole="button" onPress={() => router.push('/garage/ajouter')} style={[styles.cta, row]} pressedStyle={{ backgroundColor: Brand.gold600 }} testID="garage-choose">
            <Feather name="plus" size={18} color={C.onAccent} />
            <Text grow={1.35} style={[styles.ctaText, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
              {t('home.chooseCar')}
            </Text>
          </PressScale>
        </EveningCard>
        <PressScale accessibilityRole="button" onPress={() => router.push('/garage/vin')} style={[styles.vin, row]} pressedStyle={styles.pressed} scaleTo={0.98}>
          <View style={styles.vinIcon}>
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

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { gap: Spacing.three, paddingTop: Spacing.one },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, gap: Spacing.three },
  block: { marginTop: Spacing.two, gap: 12 },
  // The rails bring their own air above them.
  jobs: { marginTop: -Spacing.three + 4 },
  makes: { marginTop: -Spacing.three },
  flex: { flex: 1, minWidth: 0 },
  section: { fontSize: 20, lineHeight: 26, color: C.text },
  add: { width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, ...Elevation.resting },
  disabled: { opacity: 0.4 },
  pressed: { backgroundColor: C.surfacePressed },
  old: { alignItems: 'center', gap: Spacing.two, minHeight: Tap.min, paddingHorizontal: Spacing.three, borderRadius: Radius.tile, backgroundColor: C.card, ...Elevation.resting },
  full: { textAlign: 'center', paddingHorizontal: Spacing.three },

  // Where the car will be: a dashed place kept for it, on the hills.
  place: { width: 92, height: 72, marginTop: 10, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 27, lineHeight: 33, letterSpacing: -0.5, color: Brand.white },
  emptyWhy: { fontSize: 15, lineHeight: 21, color: C.onDarkMuted, marginTop: 4 },
  cta: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two, minHeight: Tap.primary + 4, marginTop: Spacing.three, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, backgroundColor: Brand.gold500 },
  ctaText: { fontSize: 16, lineHeight: 21, color: C.onAccent },
  vin: { alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  vinIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  vinLabel: { fontSize: 15, lineHeight: 20, color: C.text },
}));
