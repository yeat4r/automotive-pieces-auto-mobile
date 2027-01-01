import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Brand, familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { ltr, yearSpan } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { useTextScale } from '@/lib/text-size';
import { useGarage, type SavedVehicle } from '@/store/garage';
import { Glass } from './glass';
import { findMark, initials, MakeLogo, MarkGlyph } from './make-logo';
import { PressScale } from './press-scale';
import { Text } from './text';

/** The end of the day over the hills, cut from the owner's photograph above the car in it (scripts/make-night-photos.py). */
const SKY = require('@/assets/images/garage-sky.webp');
const SKY_NIGHT = require('@/assets/images/garage-sky-night.webp');
const SKY_RATIO = 362 / 912;

const PAD = 18;
const BADGE = 48;
/** The middle of the maker's badge, from the card's corner. */
export const BADGE_AT = PAD + BADGE / 2;

/** How much of a card this wide is sky: down to the hills, and no more than that on a tablet. */
export const skyOver = (width: number) => Math.min(Math.round(width * SKY_RATIO), 210);

/**
 * The ground of a card in the garage: the evening sky, the hills under it,
 * and from there down the navy the words are on (by night the darkest grey,
 * or the card would have no edge on a black page). Nothing in the picture is
 * a car, because none of them would be the customer's.
 */
export function EveningCard({ width, children, testID }: { width: number; children: ReactNode; testID?: string }) {
  const { dark } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={[styles.lift, { width }]} testID={testID}>
      <View style={styles.card}>
        <Image source={dark ? SKY_NIGHT : SKY} style={[styles.sky, { height: skyOver(width) }, rtl && styles.mirrored]} contentFit="cover" contentPosition="bottom" accessibilityIgnoresInvertColors />
        {children}
      </View>
    </View>
  );
}

/**
 * A car of the garage: whose it is by its badge, its name large under the
 * hills, what the garage knows of it on one line, and the one thing to do
 * with it, in gold. The make's mark is pressed into the ground behind them,
 * the way a card carries its bank's.
 *
 * Only what is known is written: the engine, the years when the shop has
 * recorded them. The mileage is the owner's to give, and its place is kept
 * for it, because the oil is counted from it.
 */
export function CarCard({ vehicle, width, main, several, mileage, onMileage }: { vehicle: SavedVehicle; width: number; /** The car every part is judged against. */ main: boolean; /** There are others: which is the main one is worth saying. */ several: boolean; mileage?: number; onMileage: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const router = useRouter();
  const setActive = useGarage((s) => s.setActive);
  const stacked = useTextScale() > 1.2;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const sky = skyOver(width);
  const mark = findMark('make', vehicle.makeSlug) ?? findMark('make', vehicle.makeName);
  const years = yearSpan(vehicle.yearFrom ?? null, vehicle.yearTo ?? null, t);
  const km = mileage != null ? `${new Intl.NumberFormat(locale === 'ar' ? 'ar-TN-u-nu-latn' : locale === 'en' ? 'en-GB' : 'fr-FR').format(mileage)} km` : null;

  return (
    <EveningCard width={width} testID={main ? 'garage-hero' : 'garage-other'}>
      <View style={[styles.emblem, { top: sky + 12 }, rtl ? styles.emblemLeft : styles.emblemRight]} pointerEvents="none">
        {mark ? <MarkGlyph mark={mark} size={EMBLEM} color={Brand.white} /> : <Text style={[styles.emblemText, { fontFamily: familyFor('headingStrong', false) }]}>{initials(vehicle.makeName)}</Text>}
      </View>

      {/* The name begins where the hills end. */}
      <View style={[styles.head, row, { marginBottom: Math.max(Spacing.three, sky + 8 - PAD - BADGE) }]}>
        <MakeLogo name={vehicle.makeName} slug={vehicle.makeSlug} size={BADGE} lifted={false} />
        <View style={styles.flex} />
        {several && main ? (
          <View style={[styles.tag, row]}>
            <Feather name="star" size={11} color={Brand.navy950} />
            <Text style={[styles.tagText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('look.principalShort')}</Text>
          </View>
        ) : null}
        <Glass tone="dark" interactive style={styles.info}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('look.bento.info')}
            onPress={() => router.push({ pathname: '/garage/vehicule/[engine]', params: { engine: vehicle.engineId } })}
            style={({ pressed }) => [styles.infoPress, pressed && styles.infoPressed]}
          >
            <Feather name="info" size={20} color={Brand.white} />
          </Pressable>
        </Glass>
      </View>

      <Text accessibilityRole="header" style={[styles.name, align, { fontFamily: familyFor('headingStrong', rtl) }]} numberOfLines={3}>
        {`${vehicle.makeName} ${vehicle.modelName}`}
      </Text>
      {years ? (
        <Text accessibilityLabel={`${t('look.fieldYears')}, ${years}`} style={[styles.years, align, { fontFamily: familyFor('body', rtl) }]}>
          {ltr(years)}
        </Text>
      ) : null}
      {/* Two cards side by side end on the same line. */}
      <View style={styles.slack} />

      <View style={[styles.facts, stacked ? null : row]}>
        <Fact label={t('picker.stepEngine')} value={ltr(vehicle.engineName)} />
        <Fact label={t('garage.mileage')} value={km ? ltr(km) : t('look.add')} icon={km ? 'edit-2' : 'plus'} onPress={onMileage} next={!stacked} />
      </View>

      {main ? (
        <PressScale
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/pieces-compatibles', params: { engine: vehicle.engineId } })}
          style={[styles.cta, row]}
          pressedStyle={styles.ctaPressed}
          testID="garage-parts"
        >
          <Feather name="check-circle" size={18} color={C.onAccent} />
          <Text grow={1.35} style={[styles.ctaText, { fontFamily: familyFor('display', rtl) }]}>
            {t('look.bento.parts')}
          </Text>
        </PressScale>
      ) : (
        <PressScale
          accessibilityRole="button"
          onPress={() => {
            feel.done();
            setActive(vehicle.engineId);
          }}
          style={[styles.cta, row]}
          pressedStyle={styles.ctaPressed}
          testID="garage-use"
        >
          <Feather name="star" size={17} color={C.onAccent} />
          <Text grow={1.35} style={[styles.ctaText, { fontFamily: familyFor('display', rtl) }]}>
            {t('look.setPrincipal')}
          </Text>
        </PressScale>
      )}
    </EveningCard>
  );
}

/** A labelled fact on the card. One that is the owner's to give is a button, and says what it takes. */
function Fact({ label, value, icon, onPress, next = false }: { label: string; value: string; icon?: 'edit-2' | 'plus'; onPress?: () => void; /** Another stands before it on the line. */ next?: boolean }) {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const facts = (
    <>
      <Text style={[styles.factLabel, { fontFamily: familyFor('bodyMedium', rtl) }]}>{label}</Text>
      <View style={[styles.factLine, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {icon === 'plus' ? <Feather name="plus" size={15} color={Brand.gold500} /> : null}
        <Text style={[styles.factValue, { fontFamily: familyFor('bodySemi', rtl) }]}>{value}</Text>
        {icon === 'edit-2' ? <Feather name="edit-2" size={12} color={Brand.gold500} /> : null}
      </View>
    </>
  );
  const place = [styles.fact, { alignItems: rtl ? ('flex-end' as const) : ('flex-start' as const) }, next && (rtl ? styles.nextRight : styles.nextLeft)];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={icon === 'plus' ? `${label}, ${value}` : `${label}, ${value}, ${t('car.update')}`} onPress={onPress} style={({ pressed }) => [place, pressed && styles.factPressed]} testID="garage-mileage">
      {facts}
    </Pressable>
  ) : (
    <View style={place}>{facts}</View>
  );
}

const EMBLEM = 230;

const useStyles = themed(({ C, dark, Elevation }) => ({
  flex: { flex: 1, minWidth: 0 },
  lift: { borderRadius: 28, ...Elevation.lifted },
  card: { flexGrow: 1, borderRadius: 28, overflow: 'hidden', padding: PAD, backgroundColor: dark ? C.stage : C.deep },
  sky: { position: 'absolute', top: 0, left: 0, right: 0 },
  mirrored: { transform: [{ scaleX: -1 }] },
  emblem: { position: 'absolute', opacity: 0.055 },
  emblemRight: { right: -52 },
  emblemLeft: { left: -52 },
  emblemText: { width: EMBLEM, fontSize: 140, lineHeight: EMBLEM, textAlign: 'center', color: Brand.white },
  head: { alignItems: 'center', gap: Spacing.two },
  tag: { alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radius.pill, backgroundColor: Brand.gold500 },
  tagText: { fontSize: 11, lineHeight: 15, color: Brand.navy950 },
  // The glass has an edge of its own: 44 to the finger inside it.
  info: { width: Tap.min + 2, height: Tap.min + 2, borderRadius: Tap.min / 2 + 1, overflow: 'hidden' },
  infoPress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  infoPressed: { backgroundColor: 'rgba(255,255,255,0.18)' },
  name: { fontSize: 29, lineHeight: 35, letterSpacing: -0.5, color: Brand.white },
  years: { fontSize: 15, lineHeight: 21, color: C.onDarkMuted },
  slack: { flexGrow: 1, minHeight: Spacing.three },
  facts: { borderRadius: Radius.tile, backgroundColor: 'rgba(255,255,255,0.09)', overflow: 'hidden' },
  fact: { flexGrow: 1, flexShrink: 1, minHeight: 56, justifyContent: 'center', gap: 1, paddingHorizontal: 14, paddingVertical: Spacing.two },
  nextLeft: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.2)' },
  nextRight: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: 'rgba(255,255,255,0.2)' },
  factPressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  factLabel: { fontSize: 11, lineHeight: 15, color: C.onDarkMuted },
  factLine: { alignItems: 'center', gap: 5 },
  factValue: { fontSize: 15, lineHeight: 20, color: Brand.white, flexShrink: 1 },
  cta: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two, minHeight: Tap.primary + 4, marginTop: 12, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, backgroundColor: Brand.gold500 },
  ctaPressed: { backgroundColor: Brand.gold600 },
  ctaText: { fontSize: 16, lineHeight: 21, color: C.onAccent },
}));
