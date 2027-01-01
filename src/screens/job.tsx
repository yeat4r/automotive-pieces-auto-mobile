import { Feather } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { jobsApi, type JobDetail, type Product } from '@/api/catalogue';
import { productApi } from '@/api/product';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Figure } from '@/components/ui/figure';
import { Group } from '@/components/ui/group';
import { JobArt } from '@/components/ui/job-rail';
import { PartImage } from '@/components/ui/part-image';
import { PressScale } from '@/components/ui/press-scale';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import { StageDock, StageHead } from '@/components/ui/stage-head';
import { Empty, Failed } from '@/components/ui/states';
import { StickyBar } from '@/components/ui/sticky-bar';
import { Text } from '@/components/ui/text';
import { Border, familyFor, IconSize, MaxContentWidth, plate, Radius, Spacing, studio, Tap } from '@/constants/theme';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useResource } from '@/hooks/use-resource';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { shortCarName } from '@/lib/car-name';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { formatDT } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { isJob, JOB_LOOKS, picksOf, sumOf, type JobId, type Pick } from '@/lib/jobs';
import { Spring } from '@/lib/motion';
import { useTextScale } from '@/lib/text-size';
import { track } from '@/services/analytics';
import { useBasketBar } from '@/store/basket-bar';
import { useCart } from '@/store/cart';
import { useGarage } from '@/store/garage';

/**
 * A job — "Faire la vidange" — as the shopping list it is.
 *
 * Someone changing their oil needs three things from two families, and the
 * question they are left with is whether each is the right one. So: one line
 * for each kind of part, holding the best the shop has for THIS car, ticked
 * already when the shop confirmed it fits, and one button for the lot. What
 * is only "à vérifier" is on the list and left for them to tick
 * (lib/jobs `picksOf`), so that the one button never slips in a guess.
 *
 * Which parts a job takes is the shop's (the website's lib/jobs). Nothing
 * here says how often, how much, or what a car needs.
 */
export default function JobScreen() {
  const styles = useStyles();
  const { t } = useI18n();
  const router = useRouter();
  const { job } = useLocalSearchParams<{ job: string }>();
  const id = isJob(job) ? job : null;
  const engineId = useGarage((s) => s.active?.engineId);
  const load = useCallback((signal: AbortSignal) => jobsApi.get(id ?? '', engineId, signal), [id, engineId]);
  const detail = useResource(load);
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/'));

  useEffect(() => {
    if (id) track('job_viewed', { job: id, vehicle: Boolean(engineId) });
  }, [id, engineId]);

  if (!id || (detail.status === 'failed' && detail.failure.kind === 'notFound')) {
    return (
      <View style={[styles.root, styles.gone]}>
        <Stack.Screen options={{ title: '' }} />
        <Empty title={t('job.gone')} body={t('job.goneWhy')} />
        <Button label={t('cart.browse')} icon="grid" onPress={() => router.navigate('/catalogue')} />
      </View>
    );
  }
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false, title: t(JOB_LOOKS[id].name) }} />
      {/* Another car is another list: what was ticked for the last one is not kept. */}
      <List
        key={`${id}|${engineId ?? ''}`}
        id={id}
        detail={detail.status === 'loaded' ? detail.data : null}
        failed={detail.status === 'failed' ? <Failed failure={detail.failure} onRetry={detail.retry} /> : null}
        onBack={back}
      />
    </View>
  );
}

function List({ id, detail, failed, onBack }: { id: JobId; detail: JobDetail | null; failed: React.ReactNode; onBack: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const insets = useSafeAreaInsets();
  const { refreshControl, gauge } = usePullRefresh(y, { top: insets.top });
  const [head, setHead] = useState(260);
  const active = useGarage((s) => s.active);
  const car = useGarage((s) => shortCarName(s.active, s.vehicles));
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  // The customer's own choices, over what the page opens with.
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [choosing, setChoosing] = useState<string | null>(null);
  const items = useCart((s) => s.items);
  const inBasket = useMemo(() => new Set(items.map((i) => i.productId)), [items]);
  const picks = picksOf(detail?.kinds ?? [], chosen, ticked, inBasket);
  const { count, total } = sumOf(picks);
  const open = (product: Product) => router.push({ pathname: '/produit/[slug]', params: { slug: product.slug } });

  const addToCart = useAddToCart();
  const addAll = () => {
    const on = picks.flatMap((p) => (p.on && p.product ? [p.product] : []));
    // Stops at the first the basket has no room for, which says so itself.
    const added = on.filter((product, i) => i === on.findIndex((x) => x.id === product.id) && addToCart(product, 1, { silent: true }));
    if (!added.length) return;
    feel.done();
    track('job_added', { job: id, parts: added.length, total });
    setTicked((was) => ({ ...was, ...Object.fromEntries(picks.map((p) => [p.kind.slug, false])) }));
    AccessibilityInfo.announceForAccessibility(t('job.added', { n: added.length }));
    const [first, ...others] = added;
    useBasketBar.getState().show({ productId: first.id, slug: first.familySlug, imageUrl: first.imageUrl }, others.map((p) => p.id));
  };

  const { width } = useWindowDimensions();
  // The figure over the button, once a larger text setting leaves no room beside it.
  const stacked = useTextScale() > 1.2;
  const now = picks.find((p) => p.kind.slug === choosing) ?? null;
  const art = JOB_LOOKS[id].art.length > 1 ? 0.7 : 1;

  return (
    <>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={refreshControl}>
        <StageHead
          title={t(JOB_LOOKS[id].name)}
          line={t(active ? 'job.tick' : 'job.noCar')}
          art={(size) => <JobArt id={id} size={Math.round(size * art)} />}
          y={y}
          onBack={onBack}
          onHeight={setHead}
        />
        <View style={styles.sheet}>
          <View style={styles.column}>
            {failed ??
              (detail ? (
                <Group inset={INSET} style={styles.group}>
                  {picks.map((pick) => (
                    <Kind
                      key={pick.kind.slug}
                      pick={pick}
                      car={car}
                      inBasket={pick.product ? inBasket.has(pick.product.id) : false}
                      onTick={() => {
                        feel.tick();
                        setTicked((was) => ({ ...was, [pick.kind.slug]: !pick.on }));
                      }}
                      onOpen={open}
                      onChoose={() => setChoosing(pick.kind.slug)}
                      onAsk={() => router.push({ pathname: '/demande', params: { q: pick.kind.name } })}
                    />
                  ))}
                </Group>
              ) : (
                <Waiting />
              ))}
            {detail ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/demande', params: { q: t(JOB_LOOKS[id].name) } })}
                style={({ pressed }) => [row, styles.ask, pressed && { opacity: 0.6 }]}
              >
                <Feather name="message-circle" size={IconSize.medium} color={C.textMuted} />
                <Text variant="hint" tone={C.text} style={align}>
                  {t('job.unsure')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Animated.ScrollView>
      {gauge}

      {detail && !failed ? (
        <StickyBar inTabs>
          <View style={stacked ? styles.payStacked : [row, styles.pay]}>
            <View style={!stacked && styles.flex}>
              <Text variant="hint" style={align} numberOfLines={1}>
                {t('job.parts', { n: count })}
              </Text>
              <Figure text={formatDT(total)} align={rtl ? 'right' : 'left'} style={[styles.sum, { fontFamily: familyFor('headingStrong', rtl) }]} />
            </View>
            {/* "Ajouter" where the whole phrase would push the total off. A screen reader hears it all. */}
            <Button label={t(width < 350 && !stacked ? 'product.addShort' : 'job.add')} accessibilityLabel={t('job.add')} onPress={addAll} disabled={!count} style={styles.go} testID="job-add" />
          </View>
        </StickyBar>
      ) : null}

      <StageDock title={t(JOB_LOOKS[id].name)} y={y} height={head} onBack={onBack} />

      <Choices
        pick={now}
        onClose={() => setChoosing(null)}
        onChoose={(product) => {
          if (!now) return;
          feel.tick();
          setChosen((was) => ({ ...was, [now.kind.slug]: product.id }));
          // Chosen by hand is wanted.
          setTicked((was) => ({ ...was, [now.kind.slug]: true }));
          setChoosing(null);
        }}
        onAll={() => {
          if (!now) return;
          setChoosing(null);
          router.push({ pathname: '/famille/[family]', params: { family: now.kind.familySlug, subcategory: now.kind.slug } });
        }}
      />
    </>
  );
}

const THUMB = 72;
/** Where a row's words start: past the edge, the picture and the gap. */
const INSET = Spacing.three + THUMB + 12;

/** One line of the list: a kind of part, and the one the shop would hand over the counter for this car. */
function Kind({ pick, car, inBasket, onTick, onOpen, onChoose, onAsk }: { pick: Pick; car: string; inBasket: boolean; onTick: () => void; onOpen: (p: Product) => void; onChoose: () => void; onAsk: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((s) => s.active?.engineId);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const { kind, product, on } = pick;

  if (!product) {
    // Every one of them is known not to fit, or none can be had: said, not left out.
    return (
      <View style={[styles.kind, row, styles.kindNone]} testID={`kind-${kind.slug}`}>
        <View style={[styles.thumb, styles.thumbNone]}>
          <PartImage slug={kind.familySlug} size={46} />
        </View>
        <View style={styles.flex}>
          <Text variant="hint" style={align}>
            {kind.name}
          </Text>
          <Text variant="body" tone={C.text} style={align}>
            {car ? t('job.noneFor', { car }) : t('job.none')}
          </Text>
          <Pressable accessibilityRole="button" onPress={onAsk} style={({ pressed }) => [styles.link, { alignSelf: rtl ? 'flex-end' : 'flex-start' }, pressed && { opacity: 0.6 }]}>
            <Text variant="hint" tone={C.text} style={styles.underline}>
              {t('expert.askShop')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const state = fitState(product);
  const others = kind.products.length - 1;
  return (
    <View style={styles.kind} testID={`kind-${kind.slug}`}>
      <View style={[row, styles.top]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[product.brand, product.name, formatDT(product.price)].filter(Boolean).join(', ')}
          onPressIn={() => productApi.prefetch(product, engineId)}
          onPress={() => onOpen(product)}
          style={({ pressed }) => [row, styles.part, pressed && { opacity: 0.7 }]}
        >
          <View style={[styles.thumb, product.imageUrl ? styles.photo : null]}>
            <PartImage slug={product.familySlug} imageUrl={product.imageUrl} size={product.imageUrl ? 60 : 52} />
          </View>
          <View style={styles.flex}>
            <Text variant="hint" style={align} numberOfLines={2}>
              {kind.name}
            </Text>
            <Text style={[styles.name, align, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={3}>
              {product.name}
            </Text>
            {state || inBasket ? (
              <View style={[row, styles.facts]}>
                {state ? (
                  <View style={[row, styles.fit]}>
                    <Feather name={FIT_LOOK[state].icon} size={13} color={C[FIT_LOOK[state].iconTone]} />
                    <Text variant="hint" tone={C[FIT_LOOK[state].tone]} style={styles.shrink}>
                      {t(FIT_LOOK[state].short)}
                    </Text>
                  </View>
                ) : null}
                {inBasket ? (
                  <View style={[row, styles.fit]}>
                    <Feather name="shopping-bag" size={12} color={C.textMuted} />
                    <Text variant="hint">{t('job.inBasket')}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </Pressable>
        <Tick on={on} label={`${kind.name} : ${product.name}`} onPress={onTick} testID={`tick-${kind.slug}`} />
      </View>
      <View style={[row, styles.foot, rtl ? { paddingRight: THUMB + 12 } : { paddingLeft: THUMB + 12 }]}>
        <Price value={product.price} compareAt={product.compareAtPrice} />
        {others > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('job.choose', { kind: kind.name })}, ${t('job.others', { n: others })}`} onPress={onChoose} style={({ pressed }) => [row, styles.others, pressed && { backgroundColor: C.surfacePressed }]} testID={`others-${kind.slug}`}>
            <Text variant="hint" tone={C.text}>
              {t('job.others', { n: others })}
            </Text>
            <Feather name="chevron-down" size={14} color={C.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** The tick: it fills and gives a little, as a pen does on a list. */
function Tick({ on, label, onPress, testID }: { on: boolean; label: string; onPress: () => void; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const full = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    full.set(withSpring(on ? 1 : 0, Spring.snappy));
  }, [on, full]);
  const disc = useAnimatedStyle(() => ({ opacity: Math.min(1, full.get() * 1.4), transform: [{ scale: 0.6 + full.get() * 0.4 }] }));
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={label} onPress={onPress} hitSlop={6} style={styles.tick} testID={testID}>
      <View style={styles.ring} />
      <Animated.View style={[styles.disc, disc]}>
        <Feather name="check" size={17} color={C.onInk} />
      </Animated.View>
    </Pressable>
  );
}

/** The others of one kind, best first, as radio rows in a sheet. Choosing one ticks it and closes. */
function Choices({ pick, onClose, onChoose, onAll }: { pick: Pick | null; onClose: () => void; onChoose: (p: Product) => void; onAll: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const { height } = useWindowDimensions();
  // Kept while the sheet goes down, or it would empty on its way.
  const [last, setLast] = useState<Pick | null>(pick);
  if (pick && pick !== last && (pick.kind !== last?.kind || pick.product !== last?.product)) setLast(pick);
  const shown = pick ?? last;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <BottomSheet visible={pick !== null} onClose={onClose} title={shown?.kind.name ?? ''} scrolls>
      <ScrollView style={{ maxHeight: Math.round(height * 0.62) }} showsVerticalScrollIndicator={false}>
        <View accessibilityRole="radiogroup">
          {shown?.kind.products.map((product, i) => {
            const on = product.id === shown.product?.id;
            const state = fitState(product);
            return (
              <Pressable
                key={product.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                accessibilityLabel={[product.name, formatDT(product.price), state ? t(FIT_LOOK[state].short) : null].filter(Boolean).join(', ')}
                onPress={() => onChoose(product)}
                style={({ pressed }) => [row, styles.choice, i > 0 && styles.rule, pressed && { backgroundColor: C.surface }]}
              >
                <View style={[styles.choiceThumb, product.imageUrl ? styles.photo : null]}>
                  <PartImage slug={product.familySlug} imageUrl={product.imageUrl} size={42} />
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.choiceName, align, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={3}>
                    {product.name}
                  </Text>
                  <View style={[row, styles.choiceLine]}>
                    <Price value={product.price} />
                    {state ? (
                      <View style={[row, styles.fit]}>
                        <Feather name={FIT_LOOK[state].icon} size={13} color={C[FIT_LOOK[state].iconTone]} />
                        <Text variant="hint" tone={C[FIT_LOOK[state].tone]}>
                          {t(FIT_LOOK[state].short)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
              </Pressable>
            );
          })}
        </View>
        {shown && shown.kind.total > shown.kind.products.length ? (
          <PressScale accessibilityRole="button" onPress={onAll} style={[row, styles.all]} pressedStyle={{ backgroundColor: C.surfacePressed }} scaleTo={0.98}>
            <Text style={[styles.allText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('job.all', { n: shown.kind.total })}</Text>
            <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={16} color={C.text} />
          </PressScale>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

/** The list before the shop has answered: its lines, where they will be. */
function Waiting() {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('state.loading')}>
      <Group inset={INSET} style={styles.group}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.kind, { flexDirection: rtl ? 'row-reverse' : 'row', gap: 12 }]}>
            <Skeleton style={{ width: THUMB, height: THUMB, borderRadius: 14 }} />
            <View style={[styles.flex, { gap: 8, alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
              <Skeleton style={{ width: '40%', height: 11, borderRadius: 6 }} />
              <Skeleton style={{ width: '88%', height: 15, borderRadius: 7 }} />
              <Skeleton style={{ width: '50%', height: 12, borderRadius: 6 }} />
              <Skeleton style={{ width: 84, height: 19, borderRadius: 8, marginTop: 10 }} />
            </View>
          </View>
        ))}
      </Group>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  gone: { justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  scroll: { flexGrow: 1, paddingBottom: Spacing.six },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  sheet: { flexGrow: 1, marginTop: -Radius.sheet, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, backgroundColor: C.background, paddingTop: Spacing.three },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, gap: Spacing.two },
  group: { ...Elevation.clipped },
  kind: { padding: Spacing.three, gap: 6 },
  top: { alignItems: 'flex-start', gap: Spacing.two },
  part: { flex: 1, minWidth: 0, gap: 12 },
  photo: plate(C),
  thumb: { width: THUMB, height: THUMB, borderRadius: 14, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbNone: { opacity: 0.5 },
  kindNone: { gap: 12 },
  facts: { alignItems: 'center', flexWrap: 'wrap', columnGap: 12 },
  name: { fontSize: 15, lineHeight: 20, color: C.text, paddingTop: 1 },
  fit: { alignItems: 'center', gap: 5, paddingTop: 2 },
  foot: { alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: Spacing.two, minHeight: Tap.min },
  others: { alignItems: 'center', gap: 4, minHeight: Tap.min, paddingHorizontal: 12, borderRadius: Radius.pill, backgroundColor: C.surface },
  tick: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center', marginTop: 8, marginHorizontal: -6 },
  ring: { position: 'absolute', width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.switchOff },
  disc: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: Tap.min, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  ask: { alignSelf: 'center', alignItems: 'center', gap: Spacing.two, minHeight: Tap.min, paddingHorizontal: Spacing.three },
  pay: { alignItems: 'center', gap: Spacing.three },
  payStacked: { gap: Spacing.two },
  sum: { fontSize: 20, lineHeight: 26, color: C.text },
  go: { flexShrink: 0, paddingHorizontal: Spacing.four },
  choice: { alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10 },
  rule: { borderTopWidth: Border.hairline, borderTopColor: C.border },
  choiceThumb: { width: 52, height: 52, borderRadius: 12, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  choiceName: { fontSize: 14, lineHeight: 18, color: C.text },
  choiceLine: { alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 2, paddingTop: 3 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: C.ink },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink },
  all: { alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: Tap.primary, marginTop: Spacing.two, borderRadius: Radius.card, backgroundColor: C.button },
  allText: { fontSize: 14, lineHeight: 19, color: C.text },
}));
