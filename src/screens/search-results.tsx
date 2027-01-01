import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { FlatList, Linking, Pressable, ScrollView, View, type FlatListInstance } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';

import type { Family, Job } from '@/api/catalogue';
import type { SearchResult } from '@/api/search';
import { Arrive } from '@/components/arrive';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Group } from '@/components/ui/group';
import { JobArt } from '@/components/ui/job-rail';
import { MakeLogo } from '@/components/ui/make-logo';
import { PartImage } from '@/components/ui/part-image';
import { Pill } from '@/components/ui/pill';
import { PressScale } from '@/components/ui/press-scale';
import { ResultRow } from '@/components/ui/result-row';
import { whatsappUrl } from '@/components/ui/shop-contact';
import { Ghost, Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { familyFor, IconSize, MaxContentWidth, Radius, Spacing, studio, Tap } from '@/constants/theme';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { RENDERS } from '@/illustrations/renders';
import { NavCar } from '@/illustrations/vehicle';
import { shortCarName } from '@/lib/car-name';
import { isJob, JOB_LOOKS } from '@/lib/jobs';
import { timed } from '@/lib/motion';
import { track } from '@/services/analytics';
import { useGarage, vehicleLabel } from '@/store/garage';

/** More parts than anybody reads down, and one screen's work for the shop. */
export const TAKE = 30;

/** `outside`: the family being searched holds nothing for it, and these are the whole shop's. */
export type Answer = { data: SearchResult; outside: boolean };

type Found = SearchResult['products'][number];

/**
 * What a search found. The parts, in one card of rows (ui/result-row), and
 * over them only what changes how they are read: that they come from outside
 * the family being searched, a spelling the shop would offer, the job the
 * words name, and which car they are judged for.
 */
export function SearchResults({
  answer,
  family,
  job,
  fitsOnly,
  onSearch,
  onFamily,
  onLeave,
  onOpen,
}: {
  answer: Answer;
  /** The family being searched, if one is. */
  family: { name: string } | null;
  job: Job | null;
  fitsOnly: boolean;
  onSearch: (q: string) => void;
  onFamily: (f: SearchResult['families'][number]) => void;
  onLeave: () => void;
  /** A part's page is being opened. */
  onOpen: () => void;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const tabBarSpace = useTabBarSpace();
  const active = useGarage((s) => s.active);
  const car = useGarage((s) => shortCarName(s.active, s.vehicles));
  const { data, outside } = answer;

  // What was typed comes before what is only close to it: a water pump that
  // fits is no answer to "vidange". An exact reference stays on top whatever
  // its verdict; after it, with a car chosen, what fits comes first. The
  // shop's relevance order holds inside each group.
  const rank = (p: Found) => (p.match === 'reference' ? 0 : (p.match === 'fuzzy' ? 4 : 1) + (!active || p.fitment === 'FITS' ? 0 : p.fitment === 'DOES_NOT_FIT' ? 2 : 1));
  const ordered = data.products.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p);
  const products = fitsOnly ? ordered.filter((p) => p.fitment === 'FITS') : ordered;
  // The close ones stand apart, under a word that says so.
  const exact = products.filter((p) => p.match !== 'fuzzy').length;
  const noneFit = active !== null && products.length > 1 && !data.products.some((p) => p.fitment === 'FITS');

  // Another search is another list: it is read from its top.
  const list = useRef<FlatListInstance>(null);
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [data.query, outside, fitsOnly]);

  const come = useSharedValue(0);
  useEffect(() => {
    come.set(withTiming(1, timed(700, Easing.linear)));
  }, [come]);

  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const chevron = <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />;

  const header = (
    <View style={styles.header}>
      {outside && family ? (
        <Text variant="body" tone={C.textMuted} style={[align, styles.elsewhere]}>
          {t('search.insideNone', { family: family.name, q: data.query })}
        </Text>
      ) : null}
      {data.didYouMean ? <DidYouMean word={data.didYouMean} onSearch={onSearch} /> : null}
      {job ? <JobAnswer job={job} /> : null}
      {products.length ? (
        <View>
          {outside ? <Text style={[styles.title, align, { fontFamily: familyFor('heading', rtl) }]}>{t('search.everywhere')}</Text> : null}
          <CountLine label={!exact ? t('search.close') : exact === TAKE ? t('search.first', { n: TAKE }) : t('search.count', { n: exact })} />
          {noneFit ? (
            <Text variant="hint" style={[align, styles.noneFit]}>
              {t('look.noneFit', { car })}
            </Text>
          ) : null}
        </View>
      ) : (
        // Words that name a family or a maker and no part of theirs: those are the answer.
        <>
          {data.families.length ? (
            <Group inset={ROW_INSET}>
              {data.families.map((f) => (
                <Pressable key={f.slug} accessibilityRole="button" onPress={() => onFamily(f)} style={({ pressed }) => [styles.line, row, pressed && { backgroundColor: C.surface }]}>
                  <View style={styles.thumb}>
                    <PartImage slug={f.familySlug} size={30} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="rowTitle" style={align}>
                      {f.name}
                    </Text>
                    {f.parentName ? (
                      <Text variant="hint" style={align}>
                        {t('search.inFamily', { family: f.parentName })}
                      </Text>
                    ) : null}
                  </View>
                  {chevron}
                </Pressable>
              ))}
            </Group>
          ) : null}
          {data.brands.length ? (
            <Group inset={ROW_INSET}>
              {data.brands.map((b) => (
                <Pressable key={b.name} accessibilityRole="button" onPress={() => onSearch(b.name)} style={({ pressed }) => [styles.line, row, pressed && { backgroundColor: C.surface }]}>
                  <MakeLogo name={b.name} kind="parts" size={40} lifted={false} />
                  <View style={styles.flex}>
                    <Text variant="rowTitle" style={align}>
                      {b.name}
                    </Text>
                    <Text variant="hint" style={align}>
                      {t('catalog.partCount', { n: b.productCount })}
                    </Text>
                  </View>
                  {chevron}
                </Pressable>
              ))}
            </Group>
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <FlatList
      ref={list}
      data={products}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[styles.column, { paddingBottom: tabBarSpace + Spacing.two }]}
      ListHeaderComponent={header}
      renderItem={({ item, index }) => (
        <>
          {exact > 0 && index === exact ? <Text style={[styles.title, align, styles.close, { fontFamily: familyFor('heading', rtl) }]}>{t('search.close')}</Text> : null}
          {/* The first answers come up into their places one after the other; the ones a further letter brings are simply there. */}
          <Arrive by={come} order={Math.min(index, 7)} rise={22}>
            <ResultRow product={item} query={data.query} first={index === 0 || index === exact} last={index === products.length - 1 || index === exact - 1} onOpen={onOpen} />
          </Arrive>
        </>
      )}
      initialNumToRender={8}
      ListFooterComponent={
        <View style={styles.foot}>
          {family && !outside ? <Button label={t('search.leaveFamily')} variant="secondary" onPress={onLeave} /> : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/demande', params: { q: data.query } })}
            style={({ pressed }) => [row, styles.ask, pressed && { opacity: 0.6 }]}
          >
            <Feather name="message-circle" size={IconSize.medium} color={C.textMuted} />
            <Text variant="hint" tone={C.text}>
              {t('job.unsure')}
            </Text>
          </Pressable>
        </View>
      }
      testID="search-results"
    />
  );
}

/** How many, and for which car. The car is also the way to change it: every tick under this line is about it. */
function CountLine({ label }: { label: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const active = useGarage((s) => s.active);
  const car = useGarage((s) => shortCarName(s.active, s.vehicles));
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  return (
    <View style={[row, styles.count]}>
      <Text variant="hint" accessibilityLiveRegion="polite" style={styles.countWords} testID="search-count">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={active ? `${t('look.shoppingForShort', { car })}, ${t('home.change')}` : t('home.chooseCar')}
        onPress={() => router.push(active ? '/garage' : '/garage/ajouter')}
        style={({ pressed }) => [row, styles.car, pressed && { opacity: 0.6 }]}
        testID="search-car"
      >
        {active ? <MakeLogo name={active.makeName} slug={active.makeSlug} size={24} lifted={false} /> : <NavCar size={18} color={C.textMuted} />}
        <Text variant="hint" tone={C.text} numberOfLines={1} style={styles.shrink}>
          {active ? car : t('home.chooseCar')}
        </Text>
        <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={14} color={C.textMuted} />
      </Pressable>
    </View>
  );
}

/** The work the words name — "vidange", "freins" — with everything it takes on one page (screens/job). */
function JobAnswer({ job }: { job: Job }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  if (!isJob(job.id)) return null;
  const look = JOB_LOOKS[job.id];
  const id = job.id;
  const confirmed = job.kinds.filter((k) => k.confirmed).length;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${t(look.name)}, ${t(look.what)}`}
      onPress={() => router.push({ pathname: '/travaux/[job]', params: { job: id } })}
      style={[row, styles.job]}
      pressedStyle={{ backgroundColor: C.surface }}
      scaleTo={0.98}
      testID="search-job"
    >
      <View style={styles.jobArt}>
        <JobArt id={id} size={look.art.length > 1 ? 34 : 44} />
      </View>
      <View style={styles.flex}>
        <Text variant="rowTitle" style={align}>
          {t(look.name)}
        </Text>
        <Text variant="hint" tone={confirmed > 1 ? C.success : C.textMuted} style={align}>
          {confirmed > 1 ? t('job.confirmed', { n: confirmed }) : t(look.what)}
        </Text>
      </View>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
    </PressScale>
  );
}

/** A spelling the shop would offer. The words typed are never changed without being asked. */
function DidYouMean({ word, onSearch }: { word: string; onSearch: (q: string) => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onSearch(word)}
      style={({ pressed }) => [styles.mean, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && { opacity: 0.6 }]}
      testID="search-mean"
    >
      <Text variant="body" tone={C.textMuted}>
        {t('search.didYouMean')}
      </Text>
      <Text variant="body" tone={C.text} style={[styles.meant, { fontFamily: familyFor('headingStrong', rtl) }]}>
        {word}
      </Text>
    </Pressable>
  );
}

/**
 * Nothing found. Not a dead end: words that do find something, one press
 * away, and the shop, who answers — with the search and the car already
 * written (demande attaches the active car).
 */
export function SearchNone({ query, didYouMean, families, onSearch }: { query: string; didYouMean: string | null; families: Family[]; onSearch: (q: string) => void }) {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const tabBarSpace = useTabBarSpace();
  const active = useGarage((s) => s.active);
  const shop = useShopSettings();
  const whatsapp = shop.status === 'loaded' ? shop.data.contact.whatsapp : null;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  return (
    <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.column, { paddingBottom: tabBarSpace + Spacing.two }]}>
      {didYouMean ? (
        <View style={styles.header}>
          <DidYouMean word={didYouMean} onSearch={onSearch} />
        </View>
      ) : null}
      <EmptyState compact art={<Image source={RENDERS.magnifier} style={{ width: 80, height: 80 }} contentFit="contain" />} title={t('search.none', { q: query })} body={t('search.noneWhy')}>
        <Button label={t('search.askShop')} icon="message-circle" onPress={() => router.push({ pathname: '/demande', params: { q: query } })} />
        <Button label={t('search.sendPhotoShort')} accessibilityLabel={t('search.sendPhoto')} icon="camera" variant="secondary" onPress={() => router.push({ pathname: '/demande', params: { photo: '1', q: query } })} />
        {whatsapp ? (
          <Button
            label={t('help.whatsapp')}
            variant="whatsapp"
            onPress={() => {
              track('whatsapp_opened', { from: 'zero_results' });
              const text = [t('search.lookingFor', { q: query }), active ? t('help.messageVehicle', { vehicle: vehicleLabel(active) ?? '' }) : null].filter(Boolean).join(' ');
              void Linking.openURL(whatsappUrl(whatsapp, text)).catch(() => undefined);
            }}
          />
        ) : null}
      </EmptyState>
      {families.length ? (
        <View style={styles.instead}>
          <Text style={[styles.title, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('search.tryThese')}</Text>
          <View style={[row, styles.wrap]}>
            {[...families]
              .sort((a, b) => b.productCount - a.productCount)
              .slice(0, 6)
              .map((f) => (
                <Pill key={f.id} label={f.name} picture={<PartImage slug={f.slug} size={24} />} onPress={() => router.push({ pathname: '/famille/[family]', params: { family: f.slug, familyName: f.name } })} />
              ))}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

/** The first answer on its way: how many there are, and the rows it will fill. */
export function SearchWaiting() {
  const styles = useStyles();
  const { rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  return (
    <Ghost style={styles.column}>
      <View style={[row, styles.count]}>
        <Skeleton style={{ width: 84, height: 11, borderRadius: 5 }} />
        <Skeleton style={{ width: 112, height: 11, borderRadius: 5 }} />
      </View>
      <View style={styles.waiting}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[row, styles.ghost]}>
            <Skeleton style={styles.ghostArt} />
            <View style={[styles.ghostWords, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
              <Skeleton style={{ width: '88%', height: 14, borderRadius: 7 }} />
              <Skeleton style={{ width: '56%', height: 12, borderRadius: 6 }} />
              <Skeleton style={{ width: '34%', height: 16, borderRadius: 7 }} />
            </View>
          </View>
        ))}
      </View>
    </Ghost>
  );
}

/** A family's row: its disc, then its words — where the hairline between two of them starts. */
const ROW_INSET = Spacing.three + 40 + 12;

const useStyles = themed(({ C, Elevation }) => ({
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three },
  header: { gap: Spacing.two, paddingBottom: Spacing.one },
  elsewhere: { paddingVertical: Spacing.two },
  noneFit: { paddingBottom: Spacing.two },
  close: { paddingTop: Spacing.four, paddingBottom: Spacing.two },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  title: { fontSize: 17, lineHeight: 23, color: C.text },
  count: { alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three, minHeight: Tap.min },
  countWords: { flexShrink: 0, maxWidth: '60%' },
  car: { flexShrink: 1, alignItems: 'center', gap: 6, minHeight: Tap.min },
  line: { alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  thumb: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  job: { alignItems: 'center', gap: 12, padding: 10, paddingHorizontal: 12, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  jobArt: { width: 56, height: 56, borderRadius: 14, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  mean: { alignItems: 'center', flexWrap: 'wrap', columnGap: 6, minHeight: Tap.min },
  meant: { textDecorationLine: 'underline' },
  foot: { gap: Spacing.two, paddingTop: Spacing.three },
  ask: { alignSelf: 'center', alignItems: 'center', gap: Spacing.two, minHeight: Tap.min, paddingHorizontal: Spacing.three },
  instead: { gap: Spacing.three, paddingBottom: Spacing.four },
  wrap: { flexWrap: 'wrap', gap: Spacing.two },
  waiting: { marginTop: Spacing.one, borderRadius: Radius.card, backgroundColor: C.card, paddingHorizontal: Spacing.three },
  ghost: { gap: 12, paddingVertical: 12 },
  ghostArt: { width: 68, height: 68, borderRadius: 14 },
  ghostWords: { flex: 1, gap: 9, justifyContent: 'center' },
}));
