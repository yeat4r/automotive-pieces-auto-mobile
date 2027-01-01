import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';

import { ApiError } from '@/api/client';
import { ordersApi, type Order, type ReturnReason, type ReturnWish } from '@/api/orders';
import { useMoment } from '@/components/arrive';
import { Awaited } from '@/components/ui/awaited';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FormField } from '@/components/ui/form-field';
import { Group } from '@/components/ui/group';
import { ChoiceGhost, GrowingChoice } from '@/components/ui/growing-choice';
import { Mark } from '@/components/ui/mark';
import { PartImage } from '@/components/ui/part-image';
import { PressScale } from '@/components/ui/press-scale';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { StickyBar } from '@/components/ui/sticky-bar';
import { Text } from '@/components/ui/text';
import { Tick } from '@/components/ui/tick';
import { Brand, familyFor, IconSize, MaxContentWidth, Radius, Spacing, studio } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useOrder } from '@/hooks/use-order';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { useI18n } from '@/i18n/provider';
import { ParcelArt } from '@/illustrations/milestone';
import { formatDate, ltr } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { Ease, Move } from '@/lib/motion';
import { appendPhoto, pickPhoto, type PickedPhoto } from '@/lib/photo';
import { coverCopy, MAX_RETURN_PHOTOS, returnErrorKey } from '@/lib/returns';
import { track } from '@/services/analytics';
import { useNotify } from '@/store/notify';
import { useOrders } from '@/store/orders';

const WISHES: ReturnWish[] = ['EXCHANGE', 'REFUND'];
const SLOT = 84;

/**
 * "Retourner une pièce" — the request, in the order a customer thinks it:
 * which part, what is wrong with it, what they would like, send. A reason
 * says what the policy has to say about it (deadline, who pays, the photo it
 * asks for) once it is the one that is given.
 *
 * Every rule on this screen is the shop's answer for this order
 * (`returnOptions`), and the shop checks it all again when the request
 * arrives. What happens after is said plainly: nothing is refunded or
 * exchanged automatically; the shop answers on the order.
 */
export default function ReturnScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const { t } = useI18n();
  const order = useOrder(ref);

  return (
    <>
      <Stack.Screen options={{ title: t('returns.form.title') }} />
      <Awaited answer={order} ghost={<Coming />}>
        {(data) => <ReturnForm order={data} />}
      </Awaited>
    </>
  );
}

/** The page before the shop has answered: one part, and the reasons under it. */
function Coming() {
  const styles = useStyles();
  const { rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const side = { alignItems: rtl ? ('flex-end' as const) : ('flex-start' as const) };
  return (
    <View style={[styles.root, styles.column]}>
      <View style={styles.block}>
        <View style={[styles.ghostWords, side]}>
          <Skeleton style={{ width: 168, height: 16, borderRadius: 7 }} />
          <Skeleton style={{ width: 210, height: 11, borderRadius: 5 }} />
        </View>
        <Group>
          <View style={[row, styles.line]}>
            <Skeleton style={styles.ghostArt} />
            <View style={[styles.flex, styles.ghostWords, side]}>
              <Skeleton style={{ width: '82%', height: 13, borderRadius: 6 }} />
              <Skeleton style={{ width: '46%', height: 13, borderRadius: 6 }} />
              <Skeleton style={{ width: 92, height: 10, borderRadius: 5 }} />
            </View>
          </View>
        </Group>
      </View>
      <View style={styles.block}>
        <View style={[styles.ghostWords, side]}>
          <Skeleton style={{ width: 144, height: 16, borderRadius: 7 }} />
        </View>
        <View style={styles.reasons}>
          {[150, 126, 172, 118, 160].map((w) => (
            <ChoiceGhost key={w} words={w} />
          ))}
        </View>
      </View>
    </View>
  );
}

function ReturnForm({ order }: { order: Order }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, locale, rtl } = useI18n();
  const router = useRouter();
  const settings = useShopSettings();
  const tokenFor = useOrders((s) => s.tokenFor);
  const notified = useNotify((s) => s.orders.includes(order.ref));
  const options = order.returnOptions ?? null;
  const car = order.vehicleLabel && ltr(order.vehicleLabel);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  // The lines that can still go back, with how many of each.
  const lines = useMemo(
    () =>
      order.items
        .filter((i) => i.id)
        .map((i) => ({ ...i, id: i.id!, returnable: options?.items.find((x) => x.orderItemId === i.id)?.returnable ?? 0 })),
    [order.items, options],
  );
  const [qty, setQty] = useState<Record<string, number>>(() => {
    const free = lines.filter((l) => l.returnable > 0);
    return free.length === 1 ? { [free[0].id]: 1 } : {};
  });
  const [reason, setReason] = useState<ReturnReason | null>(null);
  const [wish, setWish] = useState<ReturnWish>('EXCHANGE');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    track('return_opened', { ref: order.ref });
  }, [order.ref]);

  if (!options) {
    return (
      <View style={styles.centre}>
        <EmptyState art={<Feather name="package" size={48} color={C.textMuted} />} title={t('returns.form.title')} body={t('returns.notDelivered')}>
          <Button label={t('returns.sent.back')} variant="secondary" onPress={() => router.back()} />
        </EmptyState>
      </View>
    );
  }

  const rule = options.reasons.find((r) => r.reason === reason) ?? null;
  const figures = settings.status === 'loaded' ? settings.data : null;
  const chosen = Object.values(qty).some((n) => n > 0);

  async function add(from: 'camera' | 'library') {
    const photo = await pickPhoto(from).catch(() => null);
    if (photo) {
      setPhotos((p) => [...p, photo].slice(0, MAX_RETURN_PHOTOS));
      setError(null);
    }
  }

  async function send() {
    setError(null);
    if (!chosen) return setError(t('returns.err.items'));
    if (!rule) return setError(t('returns.err.reason'));
    if (rule.photo === 'required' && photos.length === 0) return setError(t('returns.err.photo'));
    setBusy(true);
    try {
      const token = await tokenFor(order.ref);
      if (!token) throw new ApiError({ kind: 'unauthorized' }, 'no token');
      const form = new FormData();
      form.append(
        'request',
        JSON.stringify({
          reason,
          wish,
          note: note.trim() || undefined,
          // Said under the button for the reasons that ask it: sending is the declaration.
          unmounted: rule.unmounted,
          items: Object.entries(qty)
            .filter(([, n]) => n > 0)
            .map(([orderItemId, n]) => ({ orderItemId, qty: n })),
        }),
      );
      for (const p of photos) await appendPhoto(form, 'photos', p);
      const result = await ordersApi.fileReturn(order.ref, token, form);
      track('return_requested', { reason: rule.reason, cover: rule.cover, photos: photos.length, wish });
      feel.done();
      setSent(result.returnRef);
    } catch (err) {
      const failure = err instanceof ApiError ? err.failure : null;
      track('return_failed', { reason: failure?.kind === 'invalid' ? (failure.reason ?? failure.field) : (failure?.kind ?? 'unknown') });
      setError(
        failure?.kind === 'rateLimited'
          ? t('returns.err.rateLimited')
          : t(returnErrorKey(failure?.kind === 'invalid' ? failure.reason : undefined)),
      );
    } finally {
      setBusy(false);
    }
  }

  const pick = (id: string, n: number) => {
    setQty((q) => ({ ...q, [id]: n }));
    setError(null);
  };

  return (
    <View style={styles.root}>
      {sent ? (
        <Sent key="sent" said={[t('returns.sent.body', { ref: sent }), notified ? t('returns.sent.push') : null].filter(Boolean).join('\n')} />
      ) : (
        <Animated.View key="form" exiting={Move.goes} style={styles.whole}>
          <KeyboardAvoidingView style={styles.whole} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
              <View style={styles.column}>
                {/* Which part: the only one is already picked. */}
                <View style={styles.block}>
                  <Section title={t('returns.form.which')} under={[t('returns.form.order', { ref: order.ref }), car].filter(Boolean).join(' · ')} />
                  <Group inset={Spacing.three + 52 + 12}>
                    {lines.map((l) => {
                      const n = qty[l.id] ?? 0;
                      const single = l.returnable === 1;
                      const fixed = single && lines.length === 1;
                      return (
                        <Pressable
                          key={l.id}
                          accessibilityRole={single && !fixed ? 'checkbox' : undefined}
                          accessibilityState={single && !fixed ? { checked: n > 0 } : undefined}
                          aria-checked={single && !fixed ? n > 0 : undefined}
                          disabled={!single || fixed}
                          onPress={() => {
                            feel.tick();
                            pick(l.id, n ? 0 : 1);
                          }}
                          style={({ pressed }) => [row, styles.line, pressed && styles.pressed]}
                        >
                          <View style={styles.art}>{l.familySlug ? <PartImage slug={l.familySlug} size={42} /> : <Feather name="package" size={IconSize.large} color={C.textMuted} />}</View>
                          <View style={styles.flex}>
                            <Text numberOfLines={3} style={[styles.part, align, { fontFamily: familyFor('bodyMedium', rtl) }]}>
                              {l.name}
                            </Text>
                            <Text variant="hint" style={align}>
                              {l.returnable < l.qty ? `${l.sku} · ${t('returns.form.alreadyIn', { n: l.qty - l.returnable })}` : l.sku}
                            </Text>
                          </View>
                          {l.returnable === 0 ? (
                            <Text variant="hint">{t('returns.form.none')}</Text>
                          ) : single ? (
                            <Mark on={n > 0} size={26} />
                          ) : (
                            <QuantityStepper value={n} min={0} max={l.returnable} size="compact" onChange={(next) => pick(l.id, next)} />
                          )}
                        </Pressable>
                      );
                    })}
                  </Group>
                </View>

                {/* What is wrong. The one that is chosen says its deadline, what it asks for and who pays. */}
                <View style={styles.block}>
                  <Section title={t('returns.form.what')} />
                  <View style={styles.reasons} accessibilityRole="radiogroup">
                    {options.reasons.map((r) => {
                      const cover = coverCopy(r.cover, r.reason, car, figures);
                      return (
                        <GrowingChoice
                          key={r.reason}
                          icon={REASON_ICON[r.reason]}
                          title={t(`returns.reason.${r.reason}`)}
                          closed={r.open ? null : t('returns.closed')}
                          selected={reason === r.reason}
                          onPress={() => {
                            setReason(r.reason);
                            setError(null);
                          }}
                        >
                          <Fact icon="clock" text={t('returns.until', { date: formatDate(r.until, locale, soon(r.until)) })} />
                          {r.photo === 'required' ? <Fact icon="camera" text={t('returns.photoNeeded')} /> : null}
                          {cover ? <Fact icon={r.cover === 'standard' ? 'info' : 'shield'} text={t(cover.key, cover.vars)} good={r.cover === 'shop'} /> : null}
                        </GrowingChoice>
                      );
                    })}
                  </View>
                </View>

                {/* What that reason asks for. */}
                {rule ? (
                  <Animated.View key="details" entering={FadeInDown.duration(420).easing(Ease.settle).reduceMotion(ReduceMotion.System)} style={styles.block}>
                    <Section title={t('returns.form.photos', { n: photos.length })} under={t(rule.photo === 'required' ? 'returns.form.photosRequired' : 'returns.form.photosOptional')} />
                    <View style={[row, styles.slots]}>
                      {photos.map((p, i) => (
                        <Animated.View key={p.uri} entering={ZoomIn.springify().duration(420).reduceMotion(ReduceMotion.System)} style={styles.slot}>
                          <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
                          <Pressable accessibilityRole="button" accessibilityLabel={t('expert.remove')} hitSlop={10} onPress={() => setPhotos((all) => all.filter((_, j) => j !== i))} style={styles.removeBtn}>
                            <Feather name="x" size={14} color={Brand.white} />
                          </Pressable>
                        </Animated.View>
                      ))}
                      {photos.length < MAX_RETURN_PHOTOS ? (
                        <>
                          {Platform.OS !== 'web' ? <AddPhoto icon="camera" label={t('expert.camera')} short={t('expert.cameraShort')} onPress={() => void add('camera')} /> : null}
                          <AddPhoto icon="image" label={t('expert.library')} short={t('expert.libraryShort')} onPress={() => void add('library')} />
                        </>
                      ) : null}
                    </View>

                    <FormField
                      label={t('returns.form.note')}
                      value={note}
                      onChangeText={setNote}
                      multiline
                      maxLength={1000}
                      placeholder={t('returns.form.notePlaceholder')}
                    />

                    <Section title={t('returns.form.wish')} />
                    <Segmented answers value={wish} onChange={setWish} options={WISHES.map((w) => ({ key: w, label: t(`returns.wish.${w}`) }))} />
                    <Text variant="hint" style={styles.centred}>
                      {t('returns.form.honest')}
                    </Text>
                  </Animated.View>
                ) : null}
              </View>
            </ScrollView>
            {/* Always under the thumb: the part (picked when there is one), the reason, send — three taps. */}
            <StickyBar>
              {error ? (
                <Text variant="body" tone={C.danger} accessibilityLiveRegion="polite" style={align}>
                  {error}
                </Text>
              ) : null}
              {rule?.unmounted ? (
                <Text variant="hint" tone={C.text} style={align}>
                  {t('returns.form.unmountedImplied')}
                </Text>
              ) : null}
              <Button label={t('returns.form.send')} icon="send" loading={busy} onPress={() => void send()} testID="return-send" />
            </StickyBar>
          </KeyboardAvoidingView>
        </Animated.View>
      )}
    </View>
  );
}

/** Arrived at the shop: the box with its tick, and where the answer will be. */
function Sent({ said }: { said: string }) {
  const styles = useStyles();
  const { t } = useI18n();
  const router = useRouter();
  const come = useMoment();
  return (
    <View style={styles.middle}>
      <EmptyState
        scene
        by={come}
        art={
          <View>
            <ParcelArt width={132} />
            <Tick size={44} after={440} style={styles.sentTick} />
          </View>
        }
        title={t('returns.sent.title')}
        body={said}
      >
        <Button label={t('returns.sent.back')} onPress={() => router.back()} />
      </EmptyState>
    </View>
  );
}

const REASON_ICON: Record<ReturnReason, React.ComponentProps<typeof Feather>['name']> = {
  WRONG_PART: 'shuffle',
  DAMAGED: 'alert-triangle',
  DOES_NOT_FIT: 'slash',
  DEFECTIVE: 'tool',
  NOT_NEEDED: 'corner-up-left',
};

/** The hour matters for a deadline two days away, and not for one next year. */
const soon = (iso: string) => new Date(iso).getTime() - Date.now() < 4 * 24 * 3600 * 1000;

/** One thing that goes with a reason. */
function Fact({ icon, text, good = false }: { icon: React.ComponentProps<typeof Feather>['name']; text: string; good?: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={[styles.fact, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Feather name={icon} size={15} color={good ? C.success : C.textMuted} style={styles.factIcon} />
      <Text variant="hint" tone={good ? C.success : C.textMuted} style={[styles.flex, styles.factText, { textAlign: rtl ? 'right' : 'left' }]}>
        {text}
      </Text>
    </View>
  );
}

function AddPhoto({ icon, label, short, onPress }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; short: string; onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.add} pressedStyle={{ backgroundColor: C.surfacePressed }}>
      <Feather name={icon} size={21} color={C.text} />
      <Text variant="hint" numberOfLines={1} maxFontSizeMultiplier={1.2} tone={C.text}>
        {short}
      </Text>
    </PressScale>
  );
}

function Section({ title, under }: { title: string; under?: string }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, align, { fontFamily: familyFor('heading', rtl) }]}>
        {title}
      </Text>
      {under ? (
        <Text variant="hint" style={align}>
          {under}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  centre: { flex: 1, justifyContent: 'center', backgroundColor: C.background },
  // No ground of its own: the form is still going out under it.
  middle: { flex: 1, justifyContent: 'center' },
  whole: { flex: 1 },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: Spacing.four },
  block: { gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  centred: { textAlign: 'center' },
  section: { gap: 2 },
  sectionTitle: { fontSize: 18, lineHeight: 24, color: C.text },
  reasons: { gap: Spacing.two },
  line: { alignItems: 'center', gap: 12, paddingHorizontal: Spacing.three, paddingVertical: 12 },
  pressed: { backgroundColor: C.surfacePressed },
  art: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', ...studio(C) },
  part: { fontSize: 15, lineHeight: 20, color: C.text },
  fact: { alignItems: 'flex-start', gap: Spacing.two },
  factIcon: { marginTop: 2 },
  factText: { fontSize: 13, lineHeight: 19 },
  slots: { gap: Spacing.two, flexWrap: 'wrap' },
  slot: { width: SLOT, height: SLOT, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: C.card },
  add: { width: SLOT, height: SLOT, borderRadius: Radius.tile, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4, ...Elevation.resting },
  removeBtn: { position: 'absolute', top: 5, right: 5, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.62)', alignItems: 'center', justifyContent: 'center' },
  sentTick: { right: -4, bottom: -2, borderColor: C.background },
  ghostWords: { gap: 8, paddingVertical: 3 },
  ghostArt: { width: 52, height: 52, borderRadius: 16 },
}));
