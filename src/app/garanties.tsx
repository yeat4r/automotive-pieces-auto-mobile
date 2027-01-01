import { Feather } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import type { Order } from '@/api/orders';
import type { ShopSettings } from '@/api/shop';
import { Arrive } from '@/components/arrive';
import { Awaited } from '@/components/ui/awaited';
import { Button } from '@/components/ui/button';
import { Fold } from '@/components/ui/fold';
import { Group } from '@/components/ui/group';
import { Ghost, Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Thumbs } from '@/components/ui/thumbs';
import { API_BASE_URL } from '@/constants/config';
import { familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { useComing } from '@/hooks/use-coming';
import { useReturnable } from '@/hooks/use-returnable';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { Milestone, ParcelArt } from '@/illustrations/milestone';
import { shortDate } from '@/lib/format';
import { openUntil } from '@/lib/returns';
import { useTextScale } from '@/lib/text-size';

/**
 * "Retours et garantie" — the shop's commitments, before anyone needs them.
 *
 * The three rules of the website's "Livraison et retours" page, with the
 * shop's own figures, as a road that starts the day a part is delivered:
 * each delay is a stone along it, and beside it what it covers and what it
 * does not, one short line each. Nobody read the three paragraphs they were;
 * no rule was lost on the way, and none added.
 *
 * Above it, for whoever has one, the delivered orders themselves with the
 * shop's date for each, one tap from the request. Then how it goes, and the
 * way to a person or to the full text.
 *
 * Opened from a part's guarantee tiles, from every order and from Compte.
 */
export default function GuaranteeScreen() {
  const { t } = useI18n();
  const settings = useShopSettings();
  return (
    <>
      <Stack.Screen options={{ title: t('guarantee.title') }} />
      <Awaited answer={settings}>{(data) => <Guarantee settings={data} />}</Awaited>
    </>
  );
}

function Guarantee({ settings }: { settings: ShopSettings }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const mine = useReturnable();
  // With a larger text setting, one step under the other: a third of the screen does not hold "commande".
  const stacked = useTextScale() > 1.2;
  // The 48 hours come from the shop; an older one that does not send them gets no stone rather than a guessed figure.
  const hours = settings.shopErrorHours ?? null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.column}>
        <YourOrders {...mine} />

        <View style={styles.card} testID="guarantee-road">
          <Stop art={<ParcelArt />} title={t('guarantee.start')}>
            <Text variant="body" tone={C.textMuted} style={align}>
              {t('guarantee.startWhy')}
            </Text>
          </Stop>
          {hours ? (
            <Stop art={<Milestone n={hours} unit={t('guarantee.hours', { n: hours })} icon="shield" />} title={t('guarantee.ours.title')}>
              <Text style={[styles.ours, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('guarantee.ours.pays')}</Text>
              <Point say="guarantee.ours.vehicle" />
              <Point say="guarantee.ours.ref" />
              <Point say="guarantee.ours.damaged" />
              <Point say="guarantee.ours.photo" icon="camera" />
            </Stop>
          ) : null}
          <Stop art={<Milestone n={settings.returnDays} unit={t('guarantee.days', { n: settings.returnDays })} icon="rotate-ccw" />} title={t('guarantee.return.title')}>
            <Point say="guarantee.return.state" />
            <Point say="guarantee.return.box" />
            <Point say="guarantee.return.fitted" icon="x" />
          </Stop>
          <Stop last art={<Milestone n={settings.warrantyMonths} unit={t('guarantee.months', { n: settings.warrantyMonths })} icon="award" />} title={t('guarantee.warranty.title')}>
            <Point say="guarantee.warranty.yes" />
            <Point say="guarantee.warranty.labour" icon="x" uncovered />
            <Point say="guarantee.warranty.wear" icon="x" uncovered />
          </Stop>
        </View>

        <Text style={[styles.section, align, { fontFamily: familyFor('heading', rtl) }]}>{t('guarantee.how')}</Text>
        <View style={[styles.card, stacked ? styles.stepsDown : [styles.steps, row]]}>
          {(
            [
              ['package', 'guarantee.how1'],
              ['camera', 'guarantee.how2'],
              ['message-circle', 'guarantee.how3'],
            ] as const
          ).map(([icon, say], i) => (
            <View key={say} style={stacked ? [styles.stepDown, row] : styles.step}>
              {i && !stacked ? <View style={[styles.link, rtl ? styles.linkRight : styles.linkLeft]} /> : null}
              <View style={styles.disc}>
                <Feather name={icon} size={IconSize.large} color={C.text} />
              </View>
              <Text style={[styles.stepText, stacked && [styles.flex, align], { fontFamily: familyFor('bodyMedium', rtl) }]}>{t(say)}</Text>
            </View>
          ))}
        </View>
        {mine.orders.length ? null : <Button label={t('guarantee.orders')} icon="package" onPress={() => router.push('/compte/commandes')} />}

        <View style={[styles.links, row]}>
          <TextLink icon="message-circle" label={t('guarantee.ask')} onPress={() => router.push('/demande')} />
          <TextLink icon="external-link" label={t('guarantee.full')} onPress={() => void Linking.openURL(`${API_BASE_URL}/livraison-retours#retours`).catch(() => undefined)} />
        </View>
      </View>
    </ScrollView>
  );
}

/** One place along the road: its drawing with the road going on under it, and its words. */
function Stop({ art, title, last = false, children }: { art: ReactNode; title: string; last?: boolean; children: ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 14 }}>
      <View style={styles.side}>
        {art}
        {last ? null : (
          <View style={styles.road} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {/* Laid over the road: a drawing in a row takes a height of its own in a browser, and the road with it. */}
            <Svg style={StyleSheet.absoluteFill} width={8} height="100%">
              <Line x1="4" y1="6" x2="4" y2="100%" stroke={C.textFaint} strokeOpacity={0.55} strokeWidth={1.6} strokeDasharray="7 7" />
            </Svg>
          </View>
        )}
      </View>
      <View style={[styles.words, last && styles.wordsLast]}>
        <Text accessibilityRole="header" style={[styles.title, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>
          {title}
        </Text>
        {children}
      </View>
    </View>
  );
}

/** One line of a rule, yes or no. `uncovered`: a list of what is left out, which a screen reader is told. */
function Point({ say, icon = 'check', uncovered = false }: { say: DictKey; icon?: 'check' | 'x' | 'camera'; uncovered?: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const words = t(say);
  return (
    <View accessible accessibilityLabel={uncovered ? t('guarantee.not', { what: words }) : words} style={[styles.point, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Feather name={icon} size={16} color={icon === 'x' ? C.danger : icon === 'camera' ? C.text : C.success} style={styles.tick} />
      <Text variant="body" tone={C.text} style={[styles.flex, { textAlign: rtl ? 'right' : 'left' }]}>
        {words}
      </Text>
    </View>
  );
}

/** The delivered orders something can still be done about, each with the shop's own date. Nobody who has none sees an empty list. */
function YourOrders({ orders, expected }: { orders: Order[]; expected: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl, locale } = useI18n();
  const router = useRouter();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const waiting = expected ? Math.min(orders.length + expected, SHOWN) : 0;
  const come = useComing(!waiting);
  // None after all: the rest of the page comes up over its place.
  if (!orders.length && !waiting) return <Fold open={false}>{null}</Fold>;
  return (
    <Fold open gap={Spacing.three}>
      <View style={styles.yours} testID="guarantee-orders">
        <View style={[styles.head, row]}>
          <Text style={[styles.section, styles.flex, styles.first, align, { fontFamily: familyFor('heading', rtl) }]}>{t('guarantee.yours')}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/compte/commandes')} style={({ pressed }) => [styles.all, row, pressed && { opacity: 0.6 }]}>
            <Text variant="hint" tone={C.text}>
              {t('catalog.seeAll')}
            </Text>
            <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={14} color={C.text} />
          </Pressable>
        </View>
        <Group inset={Spacing.three}>
          {waiting
            ? Array.from({ length: waiting }, (_, i) => (
                <Ghost key={i} leaves style={[styles.order, row]}>
                  <Skeleton style={styles.orderArt} />
                  <View style={[styles.flex, styles.orderGhost, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
                    <Skeleton style={{ width: '72%', height: 13, borderRadius: 6 }} />
                    <Skeleton style={{ width: 118, height: 10, borderRadius: 5 }} />
                  </View>
                </Ghost>
              ))
            : orders.slice(0, SHOWN).map((o, i) => {
                const until = openUntil(o);
                const name = o.items[0]?.name ?? o.ref;
                const more = o.items.length - 1;
                const said = until ? t(until.kind === 'return' ? 'guarantee.until' : 'guarantee.warrantyUntil', { date: shortDate(until.date, locale, until.kind === 'warranty') }) : '';
                return (
                  <Arrive key={o.ref} by={come} order={i * 0.6} rise={18}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t('returns.form.title')}, ${name}, ${o.ref}, ${said}`}
                      onPress={() => router.push({ pathname: '/retour/[ref]', params: { ref: o.ref } })}
                      style={({ pressed }) => [styles.order, row, pressed && { backgroundColor: C.surface }]}
                      testID={`return-${o.ref}`}
                    >
                      <Thumbs families={o.items.slice(0, 3).map((i) => i.familySlug)} size={44} />
                      <View style={[styles.flex, styles.orderWords]}>
                        <Text numberOfLines={2} style={[styles.orderName, align, { fontFamily: familyFor('bodySemi', rtl) }]}>
                          {more > 0 ? `${name} +${more}` : name}
                        </Text>
                        <Text variant="hint" tone={until?.kind === 'return' ? C.success : C.textMuted} style={align}>
                          {said}
                        </Text>
                      </View>
                      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
                    </Pressable>
                  </Arrive>
                );
              })}
        </Group>
      </View>
    </Fold>
  );
}

function TextLink({ icon, label, onPress }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [styles.textLink, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && { opacity: 0.6 }]}>
      <Feather name={icon} size={16} color={C.textMuted} />
      <Text style={[styles.textLinkWords, { fontFamily: familyFor('bodyMedium', rtl) }]}>{label}</Text>
    </Pressable>
  );
}

/** Rows shown at most: past that it is "Mes commandes". */
const SHOWN = 3;

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three },
  flex: { flex: 1, minWidth: 0 },
  card: { padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  section: { fontSize: 19, lineHeight: 25, color: C.text, marginTop: Spacing.two },

  side: { width: 64, alignItems: 'center' },
  // The road runs from one drawing to the next, whatever the words beside it take.
  road: { flex: 1, width: 8, minHeight: Spacing.three, marginTop: 4, marginBottom: 4, borderRadius: 4, backgroundColor: C.border, overflow: 'hidden' },
  words: { flex: 1, minWidth: 0, gap: 6, paddingTop: 6, paddingBottom: Spacing.four },
  wordsLast: { paddingBottom: 0 },
  title: { fontSize: 17, lineHeight: 23, color: C.text },
  ours: { fontSize: 14, lineHeight: 20, color: C.success },
  point: { alignItems: 'flex-start', gap: Spacing.two },
  tick: { marginTop: 2 },

  steps: { alignItems: 'flex-start', paddingHorizontal: Spacing.two, paddingVertical: Spacing.three },
  step: { flex: 1, alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.one },
  stepsDown: { gap: Spacing.three },
  stepDown: { alignItems: 'center', gap: 12 },
  disc: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  link: { position: 'absolute', top: 23, width: '100%', height: 2, backgroundColor: C.border },
  linkLeft: { left: '-50%' },
  linkRight: { right: '-50%' },
  stepText: { fontSize: 13, lineHeight: 18, color: C.text, textAlign: 'center' },

  yours: { gap: Spacing.two },
  head: { alignItems: 'center' },
  first: { marginTop: 0 },
  all: { alignItems: 'center', gap: 4, minHeight: Tap.min },
  order: { alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: Spacing.three, paddingVertical: 12 },
  orderWords: { gap: 2 },
  orderName: { fontSize: 15, lineHeight: 20, color: C.text },
  orderArt: { width: 44, height: 44, borderRadius: 11 },
  orderGhost: { gap: 9 },

  links: { flexWrap: 'wrap', justifyContent: 'center', columnGap: 20 },
  textLink: { alignItems: 'center', gap: 6, minHeight: Tap.min },
  textLinkWords: { fontSize: 13, lineHeight: 18, color: C.text, textDecorationLine: 'underline' },
}));
