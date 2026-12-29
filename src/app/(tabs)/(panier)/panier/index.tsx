import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { Product } from '@/api/catalogue';
import type { CartQuoteLine } from '@/api/orders';
import { Button } from '@/components/ui/button';
import { DeliveryRoad } from '@/components/ui/delivery-road';
import { FamilyName } from '@/components/ui/family-name';
import { Figure } from '@/components/ui/figure';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { BottomSheet, SheetAction } from '@/components/ui/bottom-sheet';
import { ProductTile } from '@/components/ui/product-tile';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Loading } from '@/components/ui/states';
import { RecentParts } from '@/components/ui/recent-parts';
import { StickyBar } from '@/components/ui/sticky-bar';
import { closeSwiped, SwipeRow } from '@/components/ui/swipe-row';
import { Text } from '@/components/ui/text';
import { API_BASE_URL } from '@/constants/config';
import { Brand, familyFor, IconSize, MaxContentWidth, plate, Radius, Spacing, studio, studioDisc, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { quoteOf, useCartQuote } from '@/hooks/use-cart-quote';
import { PartImage } from '@/components/ui/part-image';
import { productApi } from '@/api/product';
import { formatDT, ltr } from '@/lib/format';
import { Spring } from '@/lib/motion';
import { useTextScale } from '@/lib/text-size';
import { useI18n } from '@/i18n/provider';
import { MAX_QTY, useCart, type CartItem } from '@/store/cart';
import { track } from '@/services/analytics';
import { EmptyBasketArt } from '@/illustrations/empty-art';
import { catalogueApi, productsApi } from '@/api/catalogue';
import { PressScale } from '@/components/ui/press-scale';
import { useResource } from '@/hooks/use-resource';
import { useAccount } from '@/store/account';
import { useGarage } from '@/store/garage';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { useToast } from '@/store/toast';

/**
 * Panier.
 *
 * The lines come from the phone; every number comes from the shop. The
 * basket is re-priced on each change by the same functions checkout charges
 * with, so the total here is the total on the order — the website learnt
 * that one the hard way, when its basket showed a "Total" that was not the
 * total.
 *
 * A part that has been withdrawn, or can no longer be sourced, stays in the
 * list with a sentence saying so, and checkout waits until it is removed.
 * Silently dropping it would leave a customer wondering where their brake
 * pads went.
 *
 * What the customer takes out can be put back: a line, pushed aside or with
 * its bin, and the whole basket, are both answered with "Annuler".
 *
 * The free-delivery line is a real threshold from the shop's settings and a
 * real difference. It is information, never a countdown.
 */
export default function CartScreen() {
  const { C } = useTheme();
  const styles = useStyles();
  const tabBarSpace = useTabBarSpace();
  const { t, rtl } = useI18n();
  const router = useRouter();
  // The figure over the button, once a larger text setting leaves no room beside it.
  const stacked = useTextScale() > 1.2;
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const restore = useCart((s) => s.restore);
  const setPromoCode = useCart((s) => s.setPromoCode);
  const toast = useToast((s) => s.show);
  const { state, retry, hydrated } = useCartQuote();
  const quote = quoteOf(state);
  const lines = items.length;
  const [clearing, setClearing] = useState(false);
  // Ordering takes an account: a guest is sent to sign in, and comes back to the checkout.
  const guest = useAccount((s) => s.status) !== 'signedIn';
  // Where the shop can text, a guest goes on to the checkout and confirms
  // their number there; elsewhere they sign in first.
  const shopSettings = useShopSettings();
  const phoneCode = shopSettings.status === 'loaded' && shopSettings.data.auth?.phoneCode === true;
  const alsoLike = useAlsoLike(items, quote?.suggestion ?? null);
  useFocusEffect(
    useCallback(() => {
      track('view_cart', { lines });
    }, [lines]),
  );

  if (!hydrated) return <Loading />;

  if (items.length === 0) return <EmptyCart bottom={tabBarSpace} />;

  const lineFor = (productId: string) => quote?.lines.find((l) => l.productId === productId) ?? null;
  const stale = state.status === 'loading';
  const canCheckout = state.status === 'loaded' && !state.data.blocked;
  const count = items.reduce((n, i) => n + i.qty, 0);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const start = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const signInFirst = guest && !phoneCode;

  const takeOut = (item: CartItem) => {
    const at = items.findIndex((i) => i.productId === item.productId);
    remove(item.productId);
    toast({ message: t('cart.removed'), tone: 'neutral', action: { label: t('cart.undo'), onPress: () => restore([item], at) } });
  };

  return (
    <GestureHandlerRootView style={styles.root}>
      <FlatList
        data={items}
        onScrollBeginDrag={closeSwiped}
        keyExtractor={(i) => i.productId}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Rule}
        ListHeaderComponent={
          <View style={[styles.head, row]}>
            <View style={styles.flexText}>
              <Text style={[styles.headTitle, start, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('cart.yourCart')}</Text>
              <Text variant="hint" style={start}>
                {t('cart.itemCount', { n: count })}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('cart.clear')}
              onPress={() => setClearing(true)}
              style={({ pressed }) => [styles.roundBtn, pressed && styles.roundBtnPressed]}
            >
              <Feather name="trash-2" size={20} color={C.text} />
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <Line
            item={item}
            line={lineFor(item.productId)}
            stale={stale}
            onQty={(q) => setQty(item.productId, q)}
            onRemove={() => takeOut(item)}
            onOpen={item.slug ? () => router.push({ pathname: '/produit/[slug]', params: { slug: item.slug as string } }) : undefined}
          />
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            <PressScale
              accessibilityRole="button"
              onPress={() => router.navigate('/catalogue')}
              style={[styles.addMore, { alignSelf: rtl ? 'flex-start' : 'flex-end' }]}
              pressedStyle={styles.addMorePressed}
              scaleTo={0.97}
            >
              <Text style={[styles.addMoreText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('cart.addMore')}</Text>
            </PressScale>

            {quote ? <FreeDelivery remaining={quote.remainingForFree} threshold={quote.freeShippingThreshold} subtotal={quote.subtotal - quote.discount} /> : null}

            {/* Parts the shop links to what is in the basket, or that close
                the gap to free delivery — the shop's own choice, never a
                random part. Absent when it has none. */}
            {alsoLike.length ? (
              <View style={styles.also}>
                <Text style={[styles.alsoTitle, start, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('cart.alsoLike')}</Text>
                <View style={[styles.alsoGrid, row]}>
                  {alsoLike.map((p) => (
                    <View key={p.id} style={styles.alsoCell}>
                      <ProductTile
                        product={p}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {state.status === 'failed' ? (
              <View style={styles.notice}>
                <Text variant="hint" tone={C.danger}>
                  {t('cart.quoteFailed')}
                </Text>
                <Button label={t('state.retry')} variant="secondary" onPress={retry} />
              </View>
            ) : state.status === 'loaded' && state.data.blocked ? (
              <Text variant="hint" tone={C.danger}>
                {t('cart.blocked')}
              </Text>
            ) : null}
          </View>
        }
      />

      {/* The parts' figure and the way on, as one bar. Delivery and the
          stamp are added at checkout, so this says "Sous-total" — never a
          "Total" that is not the total. */}
      <StickyBar inTabs>
        {guest ? (
          <Text variant="hint" style={[styles.signInWhy, start]}>
            {t(phoneCode ? 'cart.phoneWhy' : 'cart.signInWhy')}
          </Text>
        ) : null}
        {signInFirst ? (
          <Button
            label={t('cart.signInToOrder')}
            icon="log-in"
            onPress={() => router.push({ pathname: '/compte/connexion', params: { then: 'checkout' } })}
            disabled={!canCheckout}
            loading={stale}
          />
        ) : (
          <View style={stacked ? styles.payStacked : [styles.payRow, row]}>
            <View style={[!stacked && styles.payAmount, stale && styles.staleText]}>
              <Text variant="hint" style={start}>
                {t('cart.subtotal')}
              </Text>
              <Figure text={quote ? formatDT(quote.subtotal - quote.discount) : '—'} align={rtl ? 'right' : 'left'} style={[styles.payFigure, { fontFamily: familyFor('headingStrong', rtl) }]} />
            </View>
            <PressScale
              accessibilityRole="button"
              accessibilityState={{ disabled: !canCheckout, busy: stale }}
              disabled={!canCheckout}
              onPress={() => router.push('/commande/livraison')}
              style={[styles.go, row, !canCheckout && styles.goDisabled]}
              pressedStyle={styles.goPressed}
              scaleTo={0.98}
            >
              <Text grow={1.35} style={[styles.goText, { fontFamily: familyFor('display', rtl) }]}>{t('cart.go')}</Text>
              <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={20} color={C.onAccent} />
            </PressScale>
          </View>
        )}
      </StickyBar>

      <BottomSheet visible={clearing} onClose={() => setClearing(false)} title={t('cart.clearTitle')}>
        <SheetAction
          icon="trash-2"
          label={t('cart.clear')}
          tone="danger"
          onPress={() => {
            track('cart_cleared', { lines });
            const all = items;
            const code = useCart.getState().promoCode;
            clear();
            setClearing(false);
            toast({
              message: t('cart.cleared'),
              tone: 'neutral',
              action: {
                label: t('cart.undo'),
                onPress: () => {
                  restore(all);
                  setPromoCode(code);
                },
              },
            });
          }}
        />
      </BottomSheet>
    </GestureHandlerRootView>
  );
}

/**
 * Up to four parts for "Vous aimerez aussi": the free-delivery suggestion the
 * quote carries, then what the shop sells with the parts in the basket (its
 * own links, and parts bought in the same orders that make mechanical sense
 * beside them — website boughtTogether). Nothing already in the basket.
 */
function useAlsoLike(items: CartItem[], suggestion: Product | null): Product[] {
  const engineId = useGarage((s) => s.active?.engineId);
  const slugs = items
    .map((i) => i.slug)
    .filter((x): x is string => !!x)
    .slice(0, 3)
    .join('|');
  const load = useCallback(
    async (signal: AbortSignal) => {
      const pages = await Promise.all(slugs.split('|').filter(Boolean).map((slug) => productApi.bySlug(slug, engineId, signal).catch(() => null)));
      return pages.flatMap((p) => p?.boughtTogether ?? []);
    },
    [slugs, engineId],
  );
  const together = useResource(load);
  const inCart = new Set(items.map((i) => i.productId));
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of [...(suggestion ? [suggestion] : []), ...(together.status === 'loaded' ? together.data : [])]) {
    if (inCart.has(p.id) || seen.has(p.id) || p.availability === 'UNAVAILABLE' || p.fitment === 'DOES_NOT_FIT') continue;
    seen.add(p.id);
    out.push(p);
  }
  return out.slice(0, 4);
}

/**
 * One part on its own card: the picture, the name in full, the verdict, and
 * under them what it comes to beside how many.
 */
function Line({
  item,
  line,
  stale,
  onQty,
  onRemove,
  onOpen,
}: {
  item: CartItem;
  line: CartQuoteLine | null;
  stale: boolean;
  onQty: (qty: number) => void;
  onRemove: () => void;
  onOpen?: () => void;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const start = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  // The shop's current view of the part when there is one; the phone's
  // snapshot while there is not.
  const product = line?.product;
  const name = product?.name ?? item.name;
  const image = product?.imageUrl ?? item.imageUrl;
  const family = product?.familySlug ?? item.familySlug;
  const problem = line && !line.buyable ? (line.product ? t('cart.lineUnavailable') : t('cart.lineGone')) : null;
  const fit = product ? fitState(product) : null;

  // Taken out, the row closes up and the ones under it come to fill its place.
  const [height, setHeight] = useState(0);
  const gone = useSharedValue(0);
  const closing = useAnimatedStyle(() => (gone.get() === 0 ? {} : { height: height * (1 - gone.get()), opacity: 1 - gone.get() * 1.4, transform: [{ scale: 1 - gone.get() * 0.06 }], overflow: 'hidden' as const }));
  const takeOut = () => {
    if (!height) return onRemove();
    gone.set(
      withSpring(1, Spring.leave, (done) => {
        if (done) runOnJS(onRemove)();
      }),
    );
  };

  return (
    <Animated.View style={closing}>
      <SwipeRow label={t('common.remove')} onAction={takeOut}>
        <View style={[styles.line, row, problem && styles.lineProblem]} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
          <Pressable
            accessibilityRole={onOpen ? 'button' : undefined}
            accessibilityLabel={name}
            disabled={!onOpen}
            onPress={onOpen}
            style={({ pressed }) => [styles.art, image ? styles.artPhoto : null, pressed && styles.pressed]}
          >
            {image ? (
              <Image source={{ uri: `${API_BASE_URL}${image}` }} style={styles.photo} contentFit="contain" />
            ) : family ? (
              <PartImage slug={family} size={60} />
            ) : (
              <Feather name="package" size={IconSize.large} color={C.textMuted} />
            )}
          </Pressable>

          <View style={styles.lineText}>
            <Text variant="body" tone={C.text} numberOfLines={2} style={start}>
              {name}
            </Text>
            {fit ? (
              <View style={[row, styles.fitLine]}>
                <Feather name={FIT_LOOK[fit].icon} size={13} color={C[FIT_LOOK[fit].iconTone]} />
                <Text variant="hint" tone={C[FIT_LOOK[fit].tone]} numberOfLines={1}>
                  {t(FIT_LOOK[fit].short)}
                </Text>
              </View>
            ) : null}
            {line?.backorder && !problem ? (
              <Text variant="hint" tone={C.cautionText} style={start}>
                {t('cart.backorder')}
              </Text>
            ) : null}
            {problem ? (
              <>
                <Text variant="hint" tone={C.danger} style={start}>
                  {problem}
                </Text>
                <Button label={t('common.remove')} variant="secondary" onPress={takeOut} style={styles.takeOut} />
              </>
            ) : (
              // The name has the line above to itself; what it costs and how many share this one.
              <View style={[row, styles.lineFoot]}>
                <View style={[styles.linePriceRoom, stale && styles.staleText]}>
                  <Figure text={line ? formatDT(line.lineTotal) : '—'} align={rtl ? 'right' : 'left'} style={[styles.linePrice, { fontFamily: familyFor('headingStrong', rtl) }]} />
                </View>
                <QuantityStepper value={item.qty} onChange={onQty} onRemove={takeOut} max={MAX_QTY} size="compact" />
              </View>
            )}
          </View>
        </View>
      </SwipeRow>
    </Animated.View>
  );
}

/**
 * How far off free delivery is — what is left to spend, the road there, and
 * at its end the shop's own threshold ("Offerte dès 150,000 DT"), all from
 * the shop's settings. Once the basket is over it the truck has arrived, and
 * the line says so.
 */
function FreeDelivery({ remaining, threshold, subtotal }: { remaining: number; threshold: number; subtotal: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const earned = remaining <= 0;
  const share = earned ? 1 : Math.max(0, Math.min(0.96, subtotal / threshold));
  const start = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <View style={styles.free} testID="free-delivery">
      <Text style={[styles.freeText, start, { fontFamily: familyFor('bodySemi', rtl) }, earned && { color: C.success }]}>
        {earned ? t('cart.freeEarned') : t('cart.toFree', { amount: formatDT(remaining) })}
      </Text>
      <DeliveryRoad share={share} />
      {earned ? null : (
        <Text variant="hint" tone={C.textMuted} style={{ textAlign: rtl ? 'left' : 'right' }}>
          {t('cart.freeFrom', { amount: formatDT(threshold) })}
        </Text>
      )}
    </View>
  );
}

function Rule() {
  const styles = useStyles();
  return <View style={styles.rule} />;
}

/**
 * The empty basket, as a place to start rather than a dead end.
 *
 * The drawing (an empty basket, two parts on their way in), what it is and
 * that it keeps what is put in it, the two ways in — then the shortcuts that
 * actually fill it: the parts the shop has confirmed for the car in the
 * garage, when there is one, and the four best-stocked families as round
 * drawings, one tap from their parts. All of it from what the shop holds;
 * nothing is suggested that it does not have.
 *
 * Laid out from the top, not centred: centred, it floated in the middle of a
 * tall phone with a hand's width of nothing above it.
 */
function EmptyCart({ bottom }: { bottom: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const active = useGarage((s) => s.active);
  const load = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(load);
  const top = families.status === 'loaded' ? [...families.data].sort((a, b) => b.productCount - a.productCount).slice(0, 4) : [];
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  return (
    <ScrollView style={styles.emptyRoot} contentContainerStyle={[styles.emptyScroll, { paddingBottom: bottom }]}>
      <View style={styles.emptyColumn}>
        <View style={styles.emptyHero}>
          <EmptyBasketArt width={232} />
          <Text style={[styles.emptyTitle, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('cart.empty')}</Text>
          <Text variant="hint" style={styles.emptyWhy}>
            {t('cart.emptyWhy')}
          </Text>
        </View>

        <View style={styles.emptyActions}>
          <Button label={t('cart.browse')} icon="grid" onPress={() => router.navigate('/catalogue')} />
          <Button label={t('cart.search')} variant="secondary" icon="search" onPress={() => router.push('/recherche')} />
        </View>

        {active ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/pieces-compatibles', params: { engine: active.engineId } })}
            style={({ pressed }) => [styles.forCar, row, pressed && styles.forCarPressed]}
          >
            <View style={styles.forCarIcon}>
              <Feather name="check-circle" size={IconSize.large} color={C.onAccent} />
            </View>
            <View style={styles.flexText}>
              <Text variant="rowTitle" numberOfLines={2}>
                {t('cart.forCar')}
              </Text>
              <Text variant="hint" tone={C.textMuted} numberOfLines={1}>
                {ltr(`${active.makeName} ${active.modelName} · ${active.engineName}`)}
              </Text>
            </View>
            <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
          </Pressable>
        ) : null}

        {top.length ? (
          <View style={styles.startCard}>
            <Text style={[styles.startTitle, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>
              {t('cart.startFamily')}
            </Text>
            <View style={[styles.startRow, row]}>
              {top.map((f) => (
                <PressScale
                  key={f.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.name}, ${t('catalog.partCount', { n: f.productCount })}`}
                  onPressIn={() => productsApi.prefetchFamily(f.slug, active?.engineId)}
                  onPress={() => router.push({ pathname: '/famille/[family]', params: { family: f.slug, familyName: f.name } })}
                  style={styles.startCell}
                  scaleTo={0.94}
                >
                  <View style={styles.startDisc}>
                    <PartImage slug={f.slug} imageUrl={f.imageUrl} size={f.imageUrl ? 56 : 38} label={f.name} fit="cover" drawn />
                  </View>
                  <FamilyName name={f.name} room={76} style={styles.startName} />
                </PressScale>
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.seen}>
        <RecentParts />
      </View>
    </ScrollView>
  );
}

const useStyles = themed(({ C, dark, Elevation }) => ({
  signInWhy: { paddingBottom: Spacing.two },
  root: { flex: 1, backgroundColor: C.background },
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },
  head: { alignItems: 'center', gap: Spacing.two, paddingBottom: Spacing.three },
  headTitle: { fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: C.text },
  roundBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, ...Elevation.resting },
  roundBtnPressed: { backgroundColor: C.surfacePressed },
  rule: { height: Spacing.two + 4 },
  fitLine: { alignItems: 'center', gap: 4 },
  linePrice: { fontSize: 16, lineHeight: 22, color: C.text },
  addMore: { minHeight: 48, paddingHorizontal: Spacing.four, borderRadius: Radius.pill, backgroundColor: C.card, justifyContent: 'center', ...Elevation.resting },
  addMorePressed: { backgroundColor: C.surfacePressed },
  addMoreText: { fontSize: 15, lineHeight: 20, color: C.text },
  also: { gap: Spacing.three, paddingTop: Spacing.two },
  alsoTitle: { fontSize: 22, lineHeight: 28, color: C.text },
  alsoGrid: { flexWrap: 'wrap', gap: Spacing.two },
  alsoCell: { width: '48.5%' },
  payRow: { alignItems: 'center', gap: Spacing.three },
  payStacked: { gap: Spacing.two },
  payAmount: { flex: 1, minWidth: 0 },
  payFigure: { fontSize: 20, lineHeight: 26, color: C.text },
  go: {
    flex: 1.3,
    minHeight: Tap.primary,
    borderRadius: Radius.pill,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
  },
  goPressed: { backgroundColor: Brand.gold600 },
  goDisabled: { opacity: 0.4 },
  goText: { fontSize: 17, lineHeight: 22, color: C.onAccent },
  emptyRoot: { flex: 1, backgroundColor: C.background },
  emptyScroll: { paddingTop: Spacing.three },
  seen: { paddingTop: Spacing.four },
  emptyColumn: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: Spacing.three, gap: Spacing.four },
  emptyHero: { alignItems: 'center', gap: Spacing.two },
  emptyTitle: { fontSize: 22, lineHeight: 28, color: C.text, textAlign: 'center', marginTop: Spacing.two },
  emptyWhy: { textAlign: 'center', maxWidth: 300 },
  emptyActions: { gap: Spacing.two },
  forCar: { alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  forCarPressed: { backgroundColor: C.surfacePressed },
  forCarIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
  flexText: { flex: 1, minWidth: 0, gap: 2 },
  startCard: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, ...Elevation.resting },
  startTitle: { fontSize: 17, lineHeight: 22, color: C.text },
  startRow: { justifyContent: 'space-between' },
  startCell: { width: '24%', alignItems: 'center', gap: 6 },
  startDisc: { width: 56, height: 56, borderRadius: 28, ...(dark ? studioDisc(C) : { backgroundColor: C.surface }), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  startName: { textAlign: 'center', fontSize: 12, lineHeight: 15 },
  centred: { textAlign: 'center' },
  line: {
    alignItems: 'flex-start',
    gap: Spacing.three - 2,
    padding: Spacing.three - 4,
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  lineProblem: { backgroundColor: C.dangerSurface },
  pressed: { backgroundColor: C.surface },
  art: {
    width: 76,
    height: 76,
    borderRadius: 14,
    ...studio(C),
    alignItems: 'center',
    justifyContent: 'center',
  },
  artPhoto: plate(C),
  photo: { width: '80%', height: '80%' },
  lineText: { flex: 1, minWidth: 0, gap: 4 },
  // The stepper goes under a price that takes the line, with a larger text setting.
  lineFoot: { alignItems: 'center', flexWrap: 'wrap', columnGap: Spacing.two, rowGap: Spacing.one },
  linePriceRoom: { flexGrow: 1, flexShrink: 0 },
  takeOut: { alignSelf: 'flex-start', marginTop: Spacing.one },
  staleText: { opacity: 0.55 },
  footer: {
    gap: Spacing.three,
    paddingTop: Spacing.three,
  },
  free: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  freeText: { fontSize: 14, lineHeight: 20, color: C.text },
  notice: { gap: Spacing.two },
}));
