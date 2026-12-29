import { Feather } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { ApiError } from '@/api/client';
import { ordersApi, type Order, type OrderStatus } from '@/api/orders';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { QuestionThread } from '@/components/ui/question-thread';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { arrivalWindow, sameDay } from '@/lib/arrival';
import { liveFrom } from '@/lib/live-order';
import { orderFace } from '@/lib/widget-faces';
import { dayMonth, estimateLine } from '@/lib/estimate-text';
import { deliveryDelay } from '@/lib/checkout';
import { OrderSummary } from '@/components/ui/order-summary';
import { Skeleton } from '@/components/ui/skeleton';
import { Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { Border, familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { PartImage } from '@/components/ui/part-image';
import { formatDate, formatDT } from '@/lib/format';
import { DELIVERY_FLOW, PICKUP_FLOW, readyToCollect, statusWord } from '@/lib/order-status';
import { useI18n } from '@/i18n/provider';
import { useOrders } from '@/store/orders';
import { useQuestions } from '@/store/questions';
import { useToast } from '@/store/toast';
import { track } from '@/services/analytics';
import { noteOrder } from '@/services/live-orders';
import { OrderNotify } from '@/components/ui/order-notify';
import { OrderRating } from '@/components/ui/order-rating';
import { OrderReturns } from '@/components/ui/order-returns';
import { DayLeaf } from '@/components/ui/day-leaf';
import { OrderRoad } from '@/components/ui/order-road';


/**
 * Suivi — where is my order?
 *
 * Answered in the first line, in words, before any timeline: the status and
 * what happens next, the website's sentences. The timeline under it is built
 * from the shop's dated history rows. A step that has happened shows WHEN it
 * happened; a step that has not shows nothing — never an estimated date,
 * because the shop has not given one and a computed one would be a promise.
 *
 * Read with the token this phone holds for the order and nothing else. A
 * phone that has the reference but lost the token is told so and pointed at
 * the recovery form, rather than shown a bare "introuvable".
 */
export default function TrackingScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const { t } = useI18n();
  const router = useRouter();
  const tokenFor = useOrders((s) => s.tokenFor);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const token = await tokenFor(ref);
      if (!token) throw new ApiError({ kind: 'unauthorized' }, 'no token on this phone');
      const read = await ordersApi.get(ref, token, signal);
      void noteOrder(read);
      return read;
    },
    [ref, tokenFor],
  );
  const order = useResource(load);
  const status = order.status === 'loaded' ? order.data.status : null;
  // Back from "Retourner une pièce" (or anything else pushed over this
  // screen): read the order again, so a request just sent is on it.
  const focusedOnce = useRef(false);
  const reload = order.status === 'loaded' ? order.reload : null;
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) reload?.();
      focusedOnce.current = true;
    }, [reload]),
  );
  useEffect(() => {
    if (status) track('order_viewed', { ref, status });
  }, [ref, status]);

  return (
    <>
      <Stack.Screen options={{ title: t('track.title') }} />
      {order.status === 'loading' ? (
        <Waiting refNumber={ref} />
      ) : order.status === 'failed' ? (
        order.failure.kind === 'unauthorized' || order.failure.kind === 'notFound' ? (
          <View style={styles.noKey}>
            <Feather name="key" size={32} color={C.textMuted} />
            <Text variant="body" style={styles.centred}>
              {t(order.failure.kind === 'unauthorized' ? 'track.noKey' : 'track.notFound')}
            </Text>
            <Button label={t('account.find')} onPress={() => router.replace({ pathname: '/compte/retrouver', params: { ref } })} />
          </View>
        ) : (
          <Failed failure={order.failure} onRetry={order.retry} />
        )
      ) : (
        <Tracking order={order.data} onRefresh={order.reload} />
      )}
    </>
  );
}

/** The page before the shop has answered: what this phone knows of the order, on the card it will stand on. */
function Waiting({ refNumber }: { refNumber: string }) {
  const styles = useStyles();
  const { t, locale, rtl } = useI18n();
  const placedAt = useOrders((s) => s.orders.find((o) => o.ref === refNumber)?.placedAt);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const), alignSelf: rtl ? ('flex-end' as const) : ('flex-start' as const) };
  return (
    <View style={styles.column} accessible accessibilityRole="progressbar" accessibilityLabel={t('state.loading')}>
      <View style={styles.hero}>
        <View style={[row, styles.heroHead]}>
          <Text style={[styles.heroSmall, styles.flexText, { textAlign: align.textAlign, fontFamily: familyFor('bodySemi', rtl) }]}>{placedAt ? t('track.placedOn', { date: formatDate(placedAt, locale) }) : ' '}</Text>
          <Text style={[styles.heroSmall, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('orders.ref', { ref: refNumber })}</Text>
        </View>
        <Skeleton style={{ width: 168, height: 30, borderRadius: 10, marginVertical: 4, alignSelf: align.alignSelf }} />
        <Skeleton style={{ width: '100%', height: 8, borderRadius: 4, marginVertical: 12 }} />
      </View>
      <View style={styles.timeline}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.step, row, i === 4 && styles.stepLast]}>
            <View style={styles.rail}>
              <Skeleton style={{ width: NODE, height: NODE, borderRadius: NODE / 2 }} />
            </View>
            <Skeleton style={{ width: 120 - i * 8, height: 14, borderRadius: 7, marginTop: 4 }} />
          </View>
        ))}
      </View>
    </View>
  );
}

function Tracking({ order, onRefresh }: { order: Order; onRefresh: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, locale, rtl } = useI18n();
  const router = useRouter();
  const toast = useToast((s) => s.show);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  const cancelled = order.status === 'CANCELLED';
  // The shop's own flow (website ORDER_STATUS_FLOW), without "Expédiée" for
  // an order collected in store (lib/order-status).
  const pickup = order.deliveryMethod === 'PICKUP';
  const FLOW = pickup ? PICKUP_FLOW : DELIVERY_FLOW;
  const reached = cancelled ? -1 : FLOW.indexOf(pickup && order.status === 'SHIPPED' ? 'PREPARED' : order.status);
  const when = (status: OrderStatus) => order.history.filter((h) => h.status === status).at(-1)?.at ?? null;


  // An answer shown here is an answer read: "Mes questions" stops calling it new.
  useEffect(() => {
    for (const q of order.questions ?? []) if (q.repliedAt) useQuestions.getState().answered(q.id, q.repliedAt);
  }, [order.questions]);

  // Cancel, while the shop has not confirmed it yet (POST …/cancel).
  const tokenFor = useOrders((s) => s.tokenFor);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // Locked on the first tap: a second POST would come back 409 "already not
  // pending" and tell the customer it was too late for a cancel that worked.
  const cancelBusy = useRef(false);
  const cancel = async () => {
    if (cancelBusy.current) return;
    cancelBusy.current = true;
    setCancelling(true);
    try {
      const token = await tokenFor(order.ref);
      if (token) await ordersApi.cancel(order.ref, token);
      track('order_cancelled', { ref: order.ref });
      toast({ message: t('track.cancelled'), tone: 'neutral' });
    } catch (err) {
      // 409 "unavailable / not_pending": the shop confirmed it in the meantime.
      const notPending = err instanceof ApiError && err.failure.kind === 'server' && err.failure.status === 409;
      toast({ message: t(notPending ? 'track.cancelTooLate' : 'track.cancelFailed'), tone: 'neutral' });
    } finally {
      cancelBusy.current = false;
      setCancelling(false);
      setConfirmCancel(false);
      onRefresh();
    }
  };

  // When it should arrive: the shop's delay for this governorate, counted
  // from the moment it was really marked shipped (lib/arrival). Before
  // shipping, the delay itself; for pickup, nothing.
  const settings = useShopSettings();
  const delay = settings.status === 'loaded' && order.deliveryMethod === 'DELIVERY' ? deliveryDelay(settings.data, order.governorate) : null;
  const shippedAt = when('SHIPPED');
  const window = order.status === 'SHIPPED' && shippedAt ? arrivalWindow(shippedAt, delay) : null;
  // The date promised with the order (lib/delivery-estimate) comes first:
  // it is what the shop said, and what a delay is measured against.
  const promised = order.estimate && order.deliveryMethod === 'DELIVERY' && (order.status === 'PENDING' || order.status === 'CONFIRMED' || order.status === 'PREPARED' || order.status === 'SHIPPED') ? order.estimate : null;
  const arrivalLine = promised
    ? t(order.late ? 'eta.promised' : 'eta.line', { when: estimateLine(promised, locale) })
    : window
    ? sameDay(window.from, window.to)
      ? t('track.arrivesOn', { date: dayMonth(window.from.toISOString(), locale) })
      : t('track.arrivesBetween', { from: formatDate(window.from.toISOString(), locale), to: formatDate(window.to.toISOString(), locale) })
    : delay && (order.status === 'PENDING' || order.status === 'CONFIRMED' || order.status === 'PREPARED')
      ? t('track.deliversIn', { delay })
      : null;

  // The day on its calendar page, by the widget's own rules: not one the shop will miss, nor one already past.
  const face = orderFace({ orders: [{ ref: order.ref, placedAt: order.createdAt }], live: { [order.ref]: liveFrom(order, delay) }, t, locale });

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />}
    >
      <View style={styles.column}>
        {cancelled ? (
          <View style={[styles.statusCard, styles.statusCancelled]}>
            <Text variant="label">{t('track.placedOn', { date: formatDate(order.createdAt, locale) })}</Text>
            <Text variant="sectionTitle">{t(statusWord(order.status, order.deliveryMethod))}</Text>
            <Text variant="hint">{t('orders.ref', { ref: order.ref })}</Text>
          </View>
        ) : (
          // The state, the day it should arrive and where it is on the road:
          // the same card as on the phone's home screen (src/widgets), so the
          // tap that opened this lands on what it was looking at.
          <View style={styles.hero} testID="track-hero">
            <View style={[row, styles.heroHead]}>
              <Text style={[styles.heroSmall, styles.flexText, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('track.placedOn', { date: formatDate(order.createdAt, locale) })}</Text>
              <Text style={[styles.heroSmall, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('orders.ref', { ref: order.ref })}</Text>
            </View>
            <View style={[row, styles.heroHead]}>
              <View style={styles.flexText}>
              <Text style={[styles.heroStatus, align, { fontFamily: familyFor('headingStrong', rtl) }]}>{t(statusWord(order.status, order.deliveryMethod))}</Text>
              {arrivalLine ? <Text style={[styles.heroLine, align, { fontFamily: familyFor('bodyMedium', rtl) }]}>{arrivalLine}</Text> : null}
              </View>
              <DayLeaf top={face.leafTop} day={face.leafDay} foot={face.leafFoot} />
            </View>
            <OrderRoad step={reached} steps={FLOW.length} icon={order.status === 'DELIVERED' ? 'check' : pickup ? 'package' : 'truck'} />
          </View>
        )}

        {/* Waiting at the counter: where and when to come, in green. */}
        {readyToCollect(order.status, order.deliveryMethod) && settings.status === 'loaded' && settings.data.pickup ? (
          <View style={[styles.ready, row]}>
            <Feather name="map-pin" size={IconSize.large} color={C.success} />
            <View style={styles.flexText}>
              <Text variant="rowTitle" tone={C.success}>
                {t('checkout.pickupAt')}
              </Text>
              <Text variant="body" tone={C.text}>
                {[settings.data.pickup.address, settings.data.pickup.hours].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
        ) : null}

        {!cancelled ? (
          <View style={styles.timeline} accessibilityRole="list">
            {FLOW.map((status, i) => {
              const done = i <= reached;
              const current = i === reached;
              const at = when(status);
              return (
                <View key={status} style={[styles.step, row, i === FLOW.length - 1 && styles.stepLast]} accessibilityLabel={`${t(statusWord(status, order.deliveryMethod))}${at ? `, ${formatDate(at, locale, true)}` : ''}`}>
                  <View style={styles.rail}>
                    <View style={[styles.node, done && styles.nodeDone, current && styles.nodeCurrent]}>
                      {done && !current ? <Feather name="check" size={12} color={C.onInk} /> : null}
                    </View>
                    {i < FLOW.length - 1 ? <View style={[styles.link, i < reached && styles.linkDone]} /> : null}
                  </View>
                  <View style={[styles.stepText, i === FLOW.length - 1 && styles.stepTextLast]}>
                    <Text variant={current ? 'rowTitle' : 'body'} tone={done ? C.text : C.textFaint}>
                      {t(statusWord(status, order.deliveryMethod))}
                    </Text>
                    {at ? <Text variant="hint">{formatDate(at, locale, true)}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Said before the customer has to ask (website lib/order-delays). */}
        {order.late && promised ? (
          <View style={[styles.late, row]} testID="order-late">
            <Feather name="alert-circle" size={IconSize.large} color={C.cautionText} />
            <Text variant="body" tone={C.text} style={styles.flexText}>
              {t(order.status === 'SHIPPED' ? 'eta.lateShipped' : 'eta.late')}
            </Text>
          </View>
        ) : null}

        {/* Delivered: the customer's word on it, for the shop. Before that:
            the option to be told when it moves (phones with push only). */}
        <OrderRating order={order} onRated={onRefresh} />
        {/* Returns: each request and the shop's answers; the way to start one while a window is open. */}
        <OrderReturns order={order} onChanged={onRefresh} />
        {!cancelled && order.status !== 'DELIVERED' ? <OrderNotify orderRef={order.ref} /> : null}

        {/* A question about this order: asked in the app, with the answers
            under it — the one way to reach the shop from here (the owner,
            October 2026: the chat only, no WhatsApp or phone beside it); and,
            while nothing has started, a way out. */}
        <View style={styles.help} testID="order-questions">
          <Text variant="rowTitle">{t('track.help')}</Text>
          {order.questions?.map((q) => <QuestionThread key={q.id} q={q} />)}
          <Button
            label={t('track.askShop')}
            icon="message-square"
            variant={order.questions?.length ? 'secondary' : 'primary'}
            onPress={() => router.push({ pathname: '/demande', params: { order: order.ref } })}
          />
        </View>
        {/* The way out, apart from the help and quieter than it: a red
            full-width button right under "WhatsApp" was one slip from a
            cancelled order. It still asks first (the sheet below). */}
        {order.status === 'PENDING' ? (
          <Pressable accessibilityRole="button" onPress={() => setConfirmCancel(true)} hitSlop={6} style={styles.cancelLink}>
            <Feather name="x-circle" size={IconSize.small} color={C.danger} />
            <Text variant="body" tone={C.danger} style={styles.cancelText}>
              {t('track.cancel')}
            </Text>
          </Pressable>
        ) : null}

        <Text variant="sectionTitle" style={styles.sectionTitle}>
          {t('track.items')}
        </Text>
        <View style={styles.items}>
          {order.items.map((item) => (
            <Pressable
              key={`${item.sku}-${item.name}`}
              accessibilityRole={item.slug ? 'button' : undefined}
              disabled={!item.slug}
              onPress={() => item.slug && router.push({ pathname: '/piece/[slug]', params: { slug: item.slug } })}
              style={({ pressed }) => [styles.item, row, pressed && styles.pressed]}
            >
              <View style={styles.art}>
                {item.familySlug ? <PartImage slug={item.familySlug} size={34} /> : <Feather name="package" size={IconSize.large} color={C.textMuted} />}
              </View>
              <View style={styles.stepText}>
                <Text variant="body" tone={C.text} numberOfLines={3}>
                  {`${item.qty} × ${item.name}`}
                </Text>
                <Text variant="hint">
                  {item.slug ? item.sku : `${item.sku} · ${t('track.noLongerSold')}`}
                </Text>
              </View>
              <Text variant="body">{formatDT(item.lineTotal)}</Text>
            </Pressable>
          ))}
        </View>

        <Text variant="sectionTitle" style={styles.sectionTitle}>
          {t('track.delivery')}
        </Text>
        <View style={styles.card}>
          <Text variant="body" tone={C.text}>
            {t(order.deliveryMethod === 'PICKUP' ? 'checkout.pickup' : 'checkout.home')}
          </Text>
          <Text variant="body">{order.customerName}</Text>
          <Text variant="body">{order.phone}</Text>
          {order.address ? <Text variant="body">{`${order.address}, ${order.governorate}`}</Text> : null}
          {order.landmark ? <Text variant="hint">{t('staff.order.landmark', { text: order.landmark })}</Text> : null}
          {order.pin ? <Text variant="hint">{t('addr.pinSet')}</Text> : null}
          {order.vehicleLabel ? <Text variant="hint">{t('checkout.forVehicle', { vehicle: order.vehicleLabel })}</Text> : null}
          <Text variant="hint">{t('checkout.cod')}</Text>
        </View>

        <Text variant="sectionTitle" style={styles.sectionTitle}>
          {t('track.amount')}
        </Text>
        <OrderSummary
          subtotal={order.subtotal}
          discount={order.discount ?? 0}
          promoCode={order.promoCode}
          deliveryFee={order.shippingFee}
          stampDuty={order.stampDuty}
          total={order.total}
          deliveryLabel={t(order.deliveryMethod === 'PICKUP' ? 'checkout.pickup' : 'cart.delivery')}
        />

      </View>

      <BottomSheet visible={confirmCancel} onClose={() => setConfirmCancel(false)} title={t('track.cancelTitle')}>
        <View style={styles.sheet}>
          <Text variant="body">{t('track.cancelBody', { ref: order.ref })}</Text>
          <Button label={t('track.cancelConfirm')} variant="danger" loading={cancelling} onPress={() => void cancel()} />
          <Button label={t('track.cancelKeep')} variant="secondary" onPress={() => setConfirmCancel(false)} />
        </View>
      </BottomSheet>
    </ScrollView>
  );
}

const NODE = 22;

const useStyles = themed(({ C, Elevation }) => ({
  ready: { alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.successSurface, borderWidth: Border.thin, borderColor: C.successBorder },
  cancelLink: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: Spacing.one, minHeight: Tap.min, paddingHorizontal: Spacing.three, marginTop: Spacing.four },
  cancelText: { textDecorationLine: 'underline' },
  scroll: { paddingBottom: Spacing.six },
  hero: { gap: Spacing.three, padding: 20, borderRadius: Radius.sheet, backgroundColor: C.card, ...Elevation.resting },
  heroHead: { alignItems: 'center', gap: Spacing.two },
  heroSmall: { fontSize: 12, lineHeight: 17, color: C.textMuted },
  heroStatus: { fontSize: 30, lineHeight: 37, letterSpacing: -0.6, color: C.text },
  heroLine: { fontSize: 15, lineHeight: 21, color: C.textMuted },
  late: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.tile,
    backgroundColor: C.cautionSurface,
    borderWidth: 1,
    borderColor: C.cautionBorder,
    marginTop: Spacing.three,
  },
  flexText: { flex: 1 },
  help: { gap: Spacing.two, marginTop: Spacing.four },
  sheet: { gap: Spacing.three, padding: Spacing.three },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.two,
  },
  centred: { textAlign: 'center' },
  noKey: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  statusCard: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  statusCancelled: {
    backgroundColor: C.dangerSurface,
  },
  timeline: {
    marginTop: Spacing.one,
    padding: 20,
    borderRadius: Radius.sheet,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  step: {
    gap: Spacing.three,
    minHeight: 56,
  },
  rail: {
    alignItems: 'center',
    width: NODE,
  },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 2,
    borderColor: C.border,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: {
    borderColor: C.ink,
    backgroundColor: C.ink,
  },
  nodeCurrent: {
    backgroundColor: C.accent,
  },
  link: {
    flex: 1,
    width: 2,
    backgroundColor: C.border,
    marginVertical: 2,
  },
  linkDone: {
    backgroundColor: C.ink,
  },
  stepText: {
    flex: 1,
    gap: 2,
    paddingBottom: Spacing.three,
  },
  // The last step has no link below it to make room for.
  stepLast: { minHeight: 0 },
  stepTextLast: { paddingBottom: 0 },
  sectionTitle: {
    paddingTop: Spacing.three,
  },
  items: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  item: {
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Tap.primary,
    paddingVertical: Spacing.one,
    borderRadius: Radius.tile,
  },
  pressed: { backgroundColor: C.surface },
  art: {
    width: 44,
    height: 44,
    borderRadius: Radius.tile,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    gap: 2,
    padding: Spacing.three,
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
}));
