import { Feather } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';

import type { Order } from '@/api/orders';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Fold } from '@/components/ui/fold';
import { PressScale } from '@/components/ui/press-scale';
import { Ghost, Skeleton } from '@/components/ui/skeleton';
import { OrderRoad } from '@/components/ui/order-road';
import { StatusPill } from '@/components/ui/status-pill';
import { Text } from '@/components/ui/text';
import { Thumbs } from '@/components/ui/thumbs';
import { ZoomFrom, ZoomLink } from '@/components/ui/zoom';
import { familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useOrderList } from '@/hooks/use-order';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useWaited } from '@/hooks/use-waited';
import { NoOrdersArt } from '@/illustrations/empty-art';
import { FINAL } from '@/lib/active-order';
import { formatDate, formatDT } from '@/lib/format';
import { liveFrom } from '@/lib/live-order';
import { Move } from '@/lib/motion';
import { orderFace } from '@/lib/widget-faces';
import { useI18n } from '@/i18n/provider';
import { useAccount } from '@/store/account';
import { useLiveOrders } from '@/store/live-orders';
import { useOrders, type PlacedOrder } from '@/store/orders';

/**
 * Mes commandes — led by what was bought, not by a reference number.
 *
 * A customer with three orders tells them apart by "the brake discs" and
 * "the oil", and by whether each has arrived. So a card shows the parts'
 * pictures, the first part's name, the order's live state, date and total;
 * the reference stays, small, for the phone call to the shop that quotes it.
 *
 * The states are read from the shop each time the screen opens (and on a
 * pull), with each order's own key, over what it said of them since the app
 * was opened (hooks/use-order). A card whose order cannot be read shows what
 * the phone remembers and no state — never a guessed one.
 */
export default function OrdersScreen() {
  const styles = useStyles();
  const { t } = useI18n();
  const router = useRouter();
  const signedIn = useAccount((s) => s.status) === 'signedIn';
  const orders = useOrders((s) => s.orders);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const { refreshControl, gauge } = usePullRefresh(y);

  const refs = orders.map((o) => o.ref).join(',');
  const { byRef, asking } = useOrderList(signedIn ? refs : '');

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: t('account.orders') }} />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.scroll} refreshControl={refreshControl}>
        <View style={styles.column}>
          {!signedIn ? (
            // Orders are the account's; signed out there are none to show.
            <EmptyState scene art={<NoOrdersArt width={240} />} title={t('orders.signInTitle')} body={t('orders.signInBody')}>
              <Button label={t('auth.row')} icon="log-in" onPress={() => router.push('/compte/connexion')} />
            </EmptyState>
          ) : orders.length === 0 ? (
            <EmptyState scene art={<NoOrdersArt width={240} />} title={t('orders.emptyTitle')} body={t('orders.emptyBody')}>
              <Button label={t('orders.shop')} onPress={() => router.navigate('/catalogue')} />
            </EmptyState>
          ) : (
            orders.map((o) => (
              <OrderCard key={o.ref} order={o} detail={byRef[o.ref] ?? null} asking={asking} />
            ))
          )}
          {/* Recovering an order puts it on this phone: an account's thing. */}
          {signedIn ? <FindRow onPress={() => router.push('/compte/retrouver')} /> : null}
        </View>
      </Animated.ScrollView>
      {gauge}
    </View>
  );
}

function OrderCard({ order, detail, asking }: { order: PlacedOrder; detail: Order | null; asking: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, locale, rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const side = { alignItems: rtl ? ('flex-end' as const) : ('flex-start' as const) };

  const reading = !detail && asking;
  const comes = useWaited(reading) ? Move.comes : undefined;
  const name = detail?.items[0]?.name ?? order.lead?.name ?? null;
  const families = detail ? detail.items.slice(0, 3).map((i) => i.familySlug) : (order.lead?.families ?? []);
  const more = detail ? detail.items.length - 1 : 0;
  const known = useLiveOrders((s) => s.byRef[order.ref]);
  // Until the shop has answered, what the phone remembers of its state is the room it takes on the card, and is not said.
  const live = detail ? (known?.status === detail.status ? known : liveFrom(detail)) : reading ? known : undefined;
  // The same words as the widget and Accueil (lib/widget-faces), for this order alone.
  const face = live && !FINAL.includes(live.status) ? orderFace({ orders: [order], live: { [order.ref]: live }, t, locale }) : null;
  const moving = face?.on ? face : null;
  const placed = t('orders.placed', { date: formatDate(order.placedAt, locale) });
  const pillGhost = reading && live && !moving ? <Skeleton style={styles.pillGhost} /> : null;

  return (
    <ZoomLink href={{ pathname: '/suivi/[ref]', params: { ref: order.ref } }}>
      <PressScale accessibilityRole="button" accessibilityLabel={[name, order.ref].filter(Boolean).join(', ')} style={styles.door} scaleTo={0.98}>
        <ZoomFrom style={styles.card}>
          <>
            <View style={[row, styles.top]}>
              <View style={styles.fill}>
                {name || !reading ? (
                  <Animated.View key="here" entering={comes} style={[row, styles.what]}>
                    <Thumbs families={families} />
                    <View style={styles.flex}>
                      <Text numberOfLines={2} style={[styles.name, align, { fontFamily: familyFor('bodySemi', rtl) }]}>
                        {name ?? t('done.items', { n: order.itemCount })}
                      </Text>
                      {more > 0 ? (
                        <Text variant="hint" style={align}>
                          {t('orders.more', { n: more })}
                        </Text>
                      ) : null}
                      {detail && !moving ? (
                        <Animated.View entering={comes}>
                          <StatusPill status={detail.status} method={detail.deliveryMethod} />
                        </Animated.View>
                      ) : pillGhost ? (
                        <Ghost style={side}>{pillGhost}</Ghost>
                      ) : null}
                    </View>
                  </Animated.View>
                ) : (
                  <Animated.View key="wait" exiting={Move.melts}>
                    <Ghost style={[row, styles.what]}>
                      <Skeleton style={styles.art} />
                      <View style={[styles.flex, styles.words, side]}>
                        <Skeleton style={{ width: '88%', height: 14, borderRadius: 7 }} />
                        <Skeleton style={{ width: '52%', height: 14, borderRadius: 7 }} />
                        {pillGhost}
                      </View>
                    </Ghost>
                  </Animated.View>
                )}
              </View>
              <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
            </View>
            {/* Still on its way: where, and for when, without opening it. */}
            <Fold open={Boolean(moving)} gap={Spacing.three}>
              {moving ? (
                detail ? (
                  <Animated.View key="here" entering={comes} style={styles.way}>
                    <View style={[row, styles.wayHead]}>
                      <Text style={[styles.wayState, { fontFamily: familyFor('bodySemi', rtl) }]}>{moving.status}</Text>
                      <Text style={[styles.flex, styles.wayWhen, { textAlign: rtl ? 'left' : 'right' }, moving.late && { color: C.danger }]} variant="hint" numberOfLines={1}>
                        {moving.line}
                      </Text>
                    </View>
                    <OrderRoad step={moving.step} steps={moving.steps} icon={detail.deliveryMethod === 'PICKUP' ? 'package' : 'truck'} />
                  </Animated.View>
                ) : (
                  <Animated.View key="wait" exiting={Move.melts}>
                    <Ghost style={styles.way}>
                      <View style={[row, styles.wayHead, styles.wayGhost]}>
                        <Skeleton style={{ width: 84, height: 13, borderRadius: 6 }} />
                        <Skeleton style={{ width: 112, height: 11, borderRadius: 5 }} />
                      </View>
                      <Skeleton style={styles.roadGhost} />
                    </Ghost>
                  </Animated.View>
                )
              ) : null}
            </Fold>
            <View style={[row, styles.foot]}>
              <View style={styles.flex}>
                {/* Already said over the road when nothing is known of the arrival. */}
                {moving?.line === placed ? null : (
                  <Text variant="hint" style={align}>
                    {placed}
                  </Text>
                )}
                <Text style={[styles.ref, align, { fontFamily: familyFor('body', rtl) }]}>{t('orders.ref', { ref: order.ref })}</Text>
              </View>
              <Text style={[styles.total, { fontFamily: familyFor('headingStrong', rtl) }]}>{formatDT(order.total)}</Text>
            </View>
          </>
        </ZoomFrom>
      </PressScale>
    </ZoomLink>
  );
}

function FindRow({ onPress }: { onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={[styles.find, { flexDirection: rtl ? 'row-reverse' : 'row' }]} scaleTo={0.98}>
      <View style={styles.findIcon}>
        <Feather name="search" size={IconSize.medium} color={C.text} />
      </View>
      <View style={styles.flex}>
        <Text variant="body" tone={C.text} style={{ textAlign: rtl ? 'right' : 'left' }}>
          {t('account.find')}
        </Text>
        <Text variant="hint" style={{ textAlign: rtl ? 'right' : 'left' }}>
          {t('account.findWhy')}
        </Text>
      </View>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
    </PressScale>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  scroll: { paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingTop: Spacing.three, gap: Spacing.three },
  flex: { flex: 1, gap: 4 },
  fill: { flex: 1 },
  door: { borderRadius: Radius.card },
  card: {
    backgroundColor: C.card,
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.three,
    ...Elevation.resting,
  },
  top: { alignItems: 'center', gap: Spacing.three },
  what: { alignItems: 'center', gap: Spacing.three },
  art: { width: 64, height: 64, borderRadius: 16 },
  words: { gap: 7 },
  pillGhost: { width: 78, height: 22, borderRadius: Radius.pill },
  way: { gap: 2 },
  wayHead: { alignItems: 'baseline', gap: Spacing.two },
  wayGhost: { height: 20, alignItems: 'center', justifyContent: 'space-between' },
  roadGhost: { height: 8, borderRadius: 4, marginVertical: 12 },
  wayState: { fontSize: 15, lineHeight: 20, color: C.text },
  wayWhen: { color: C.textMuted },
  name: { fontSize: 16, lineHeight: 21, color: C.text },
  foot: { alignItems: 'flex-end', gap: Spacing.three, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  ref: { fontSize: 12, lineHeight: 16, color: C.textMuted, letterSpacing: 0.2 },
  total: { fontSize: 18, lineHeight: 24, color: C.text },
  find: {
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Tap.primary,
    padding: Spacing.three,
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  findIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
}));
