import { Stack, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { vehiclesApi, type Make } from '@/api/vehicles';
import { PickerScreen, type PickerItem } from '@/components/picker-screen';
import type { TrailStep } from '@/components/ui/chip';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { familyFor, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { CarteGrise } from '@/illustrations/carte-grise';
import { ROW_MARK } from '@/components/ui/list-row';
import { MakeLogo } from '@/components/ui/make-logo';
import { PressScale } from '@/components/ui/press-scale';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { VehicleCard } from '@/components/ui/vehicle-card';
import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { Rail } from '@/components/ui/rail';
import { ZoomFrom, ZoomLink } from '@/components/ui/zoom';

/** How many makes get a badge on the rail above the full list. */
const RAIL_SIZE = 8;
const BADGE = 60;

/** A make's own step: its models. */
const modelsOf = (make: Make): Href => ({ pathname: '/garage/ajouter/[make]', params: { make: make.slug, makeName: make.name, makeId: make.id } });

/**
 * Step 1 — the make.
 *
 * Every manufacturer the shop has vehicle data for, including the ones it
 * currently has no parts for. That is deliberate and it is the decision this
 * whole flow turns on: fitment coverage is thin, so a picker that listed only
 * makes with parts behind them would be a very short list, and a customer
 * whose car was missing from it would conclude the shop does not serve their
 * car rather than that this particular table is incomplete.
 *
 * First, before the step itself, the registration card, large: most
 * customers do not know their model's generation or their engine, and the
 * VIN on the card names the make — and for many cars the model and the
 * year — without their having to (the owner, October 2026: "the VIN decoder
 * first, as a big option"). Then "or choose it yourself", and the step.
 *
 * Above the list, two shortcuts, each only when it has something behind it:
 *
 *   the cars already in the garage, one tap to switch back to one;
 *
 *   a rail of round make badges — always there, above the registration
 *   card: the makes the shop has the most parts for first, then the ones it
 *   has the most models of (both real counts; nothing invented), so the rail
 *   is never empty just because fitment data is still thin — which is how it
 *   once disappeared on a live catalogue. A badge is the shop's uploaded logo when there is
 *   one, otherwise the make's real mark (illustrations/marques — there to
 *   say which car, the way every parts catalogue does), and initials only
 *   for a make nobody has a mark for.
 */
export default function MakesScreen() {
  const { t } = useI18n();

  const load = useCallback((signal: AbortSignal) => vehiclesApi.makes(signal), []);
  const resource = useResource(load);

  const toItems = useCallback(
    (makes: Make[]): PickerItem[] =>
      makes.map((make) => ({
        key: make.id,
        title: make.name,
        detail: [t('picker.modelCount', { n: make.modelCount }), make.partCount > 0 ? t('catalog.partCount', { n: make.partCount }) : null].filter(Boolean).join(' · '),
        haystack: make.name,
        leading: <MakeLogo name={make.name} slug={make.slug} logoUrl={make.logoUrl} size={ROW_MARK} lifted={false} />,
        href: modelsOf(make),
      })),
    [t],
  );

  const trail: TrailStep[] = [
    { label: t('picker.stepMake'), state: 'current' },
    { label: t('picker.stepModel'), state: 'upcoming' },
    { label: t('picker.stepEngine'), state: 'upcoming' },
  ];

  const topMakes = useMemo(
    () =>
      resource.status === 'loaded'
        ? [...resource.data]
            .sort((a, b) => b.partCount - a.partCount || b.modelCount - a.modelCount || a.name.localeCompare(b.name))
            .slice(0, RAIL_SIZE)
        : [],
    [resource],
  );

  return (
    <>
      <Stack.Screen options={{ title: t('home.chooseCar') }} />
      <PickerScreen
        trail={trail}
        heading={t('look.whichMake')}
        filterPlaceholder={t('look.brandSearch')}
        alwaysFilter
        resource={resource}
        toItems={toItems}
        emptyTitle={t('picker.noMakes')}
        header={<Shortcuts topMakes={topMakes} />}
        lead={<VinFirst />}
      />
    </>
  );
}

function Shortcuts({ topMakes }: { topMakes: Make[] }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const vehicles = useGarage((s) => s.vehicles);
  const active = useGarage((s) => s.active);
  const setActive = useGarage((s) => s.setActive);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  return (
    <>
      {topMakes.length ? (
        <Rail style={styles.railBar} contentContainerStyle={[styles.rail, row]}>
          {topMakes.map((m) => (
            <ZoomLink key={m.id} href={modelsOf(m)}>
              <PressScale accessibilityRole="button" accessibilityLabel={m.partCount > 0 ? `${m.name}, ${t('catalog.partCount', { n: m.partCount })}` : m.name} style={styles.badge} scaleTo={0.94}>
                <ZoomFrom style={styles.mark}>
                  <MakeLogo name={m.name} slug={m.slug} logoUrl={m.logoUrl} size={BADGE} />
                </ZoomFrom>
                <Text variant="hint" tone={C.text} numberOfLines={1} style={styles.badgeName}>
                  {m.name}
                </Text>
              </PressScale>
            </ZoomLink>
          ))}
        </Rail>
      ) : null}

      {vehicles.length ? (
        <View style={styles.block}>
          <Text style={[styles.section, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('look.recentVehicles')}</Text>
          {vehicles.map((v) => (
            <VehicleCard
              key={v.engineId}
              vehicle={v}
              principal={v.engineId === active?.engineId}
              compactArt
              onPress={() => {
                setActive(v.engineId);
                router.dismissAll();
              }}
            />
          ))}
        </View>
      ) : null}

      <Text style={[styles.section, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('picker.allMakes')}</Text>
    </>
  );
}

/**
 * The registration card as the first way in: the shop's navy, a light on
 * the card with its serial-number line, the title and the gold button — no
 * paragraph (the owner, October 2026). Under it, "or choose it yourself"
 * leads into the make step.
 */
function VinFirst() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  return (
    <View style={styles.vinWrap}>
      <SpotlightCard kicker={t('look.vinFirstKicker')} title={t('look.vinFirstTitle')} art={(width) => <CarteGrise width={width} />} ratio={176 / 250} testID="vin-first">
        <Button label={t('look.vinFirstCta')} icon="credit-card" onPress={() => router.push('/garage/vin')} />
      </SpotlightCard>
      <View style={[styles.orRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <View style={styles.orLine} />
        <Text variant="hint" tone={C.textMuted}>
          {t('look.orPickMake')}
        </Text>
        <View style={styles.orLine} />
      </View>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  section: { fontSize: 17, lineHeight: 23, color: C.text },
  vinWrap: { gap: Spacing.three },
  orRow: { alignItems: 'center', gap: Spacing.two },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.border },
  block: { gap: Spacing.two },
  // The rail bleeds to the screen edge so the next badge peeks.
  railBar: { flexGrow: 0, flexShrink: 0, marginHorizontal: -Spacing.three },
  rail: { gap: Spacing.three, paddingVertical: Spacing.one, paddingHorizontal: Spacing.three },
  // As wide as its name: "Volkswagen" in a larger text is wider than its logo.
  badge: { minWidth: 72, alignItems: 'center', gap: Spacing.one, paddingVertical: Spacing.one, borderRadius: Radius.tile },
  badgeName: { textAlign: 'center' },
  mark: { width: BADGE, height: BADGE, borderRadius: BADGE / 2 },
}));
