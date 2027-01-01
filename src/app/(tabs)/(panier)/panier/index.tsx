import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { LayoutAnimationConfig, runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Family, Product } from '@/api/catalogue';
import type { CartQuoteLine } from '@/api/orders';
import { BasketScene, SCENE_HOLDS } from '@/components/ui/basket-scene';
import { Button } from '@/components/ui/button';
import { DeliveryRoad } from '@/components/ui/delivery-road';
import { FamilyName } from '@/components/ui/family-name';
import { Fold } from '@/components/ui/fold';
import { Key } from '@/components/ui/key';
import { Figure } from '@/components/ui/figure';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { BottomSheet, SheetAction } from '@/components/ui/bottom-sheet';
import { MakeLogo } from '@/components/ui/make-logo';
import { ProductTile } from '@/components/ui/product-tile';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Rail } from '@/components/ui/rail';
import { Loading } from '@/components/ui/states';
import { RecentParts } from '@/components/ui/recent-parts';
import { SearchLauncher } from '@/components/ui/search-launcher';
import { StickyBar } from '@/components/ui/sticky-bar';
import { closeSwiped, SwipeRow } from '@/components/ui/swipe-row';
import { Text } from '@/components/ui/text';
import { API_BASE_URL } from '@/constants/config';
import { familyFor, IconSize, MaxContentWidth, plate, Radius, Spacing, studio, studioDisc, Tap } from '@/constants/theme';
import { useDim } from '@/hooks/use-dim';
import { themed, useTheme } from '@/hooks/use-theme';
import { quoteOf, useCartQuote } from '@/hooks/use-cart-quote';
import { PartImage } from '@/components/ui/part-image';
import { productApi } from '@/api/product';
import { formatDT } from '@/lib/format';
import { Move, Spring } from '@/lib/motion';
import { useTextScale } from '@/lib/text-size';
import { useI18n } from '@/i18n/provider';
import { MAX_QTY, useCart, type CartItem } from '@/store/cart';
import { track } from '@/services/analytics';
import { BasketArt } from '@/illustrations/empty-art';
import { NavCar } from '@/illustrations/vehicle';
import { catalogueApi } from '@/api/catalogue';
import { PressScale } from '@/components/ui/press-scale';
import { useResource } from '@/hooks/use-resource';
import { useAccount } from '@/store/account';
import { useGarage } from '@/store/garage';
import { useRecentParts } from '@/store/recent-parts';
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
  const { width } = useWindowDimensions();
  // The figure over the button, where a larger text setting or a narrow phone leaves no room beside it.
  const stacked = useTextScale() > 1.2 || width < 350;
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const restore = useCart((s) => s.restore);
  const setPromoCode = useCart((s) => s.setPromoCode);
  const toast = useToast((s) => s.show);
  const { state, retry, hydrated } = useCartQuote();
  const quote = quoteOf(state);
  const stale = state.status === 'loading';
  const dim = useDim(stale);
  const lines = items.length;
  const [clearing, setClearing] = useState(false);
  // Ordering takes an account: a guest is sent to sign in, and comes back to the checkout.
  const guest = useAccount((s) => s.status) !== 'signedIn';
  // Where the shop can text, a guest goes on to the checkout and confirms
  // their number there; elsewhere they sign in first.
  const shopSettings = useShopSettings();
  const phoneCode = shopSettings.status === 'loaded' && shopSettings.data.auth?.phoneCode === true;
  const alsoLike = useAlsoLike(items, quote?.suggestion ?? null);
  // Pressed while the shop is still adding up: the key stays down, and the order opens on its answer.
  const [wanted, setWanted] = useState(false);
  const checkout = useCallback(() => router.push('/commande/livraison'), [router]);
  useEffect(() => {
    if (!wanted || state.status === 'loading') return;
    const answer = setTimeout(() => {
      setWanted(false);
      if (state.status === 'loaded' && !state.data.blocked) checkout();
    }, 0);
    return () => clearTimeout(answer);
  }, [wanted, state, checkout]);
  useFocusEffect(
    useCallback(() => {
      track('view_cart', { lines });
    }, [lines]),
  );

  if (!hydrated) return <Loading />;

  if (items.length === 0) return <EmptyCart bottom={tabBarSpace} />;

  const lineFor = (productId: string) => quote?.lines.find((l) => l.productId === productId) ?? null;
  const canCheckout = state.status === 'loaded' && !state.data.blocked;
  const shut = !stale && !canCheckout;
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
            <Fold open={alsoLike.length > 0} gap={Spacing.three}>
              {alsoLike.length ? (
                <View style={styles.also}>
                  <Text style={[styles.alsoTitle, start, { fontFamily: familyFor('headingStrong', rtl) }]}>{t('cart.alsoLike')}</Text>
                  <LayoutAnimationConfig skipEntering>
                    <View style={[styles.alsoGrid, row]}>
                      {alsoLike.map((p) => (
                        <Animated.View key={p.id} entering={Move.comes} layout={Move.glides} style={styles.alsoCell}>
                          <ProductTile product={p} />
                        </Animated.View>
                      ))}
                    </View>
                  </LayoutAnimationConfig>
                </View>
              ) : null}
            </Fold>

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
            disabled={!stale && !canCheckout}
          />
        ) : (
          <View style={stacked ? styles.payStacked : [styles.payRow, row]}>
            <Animated.View style={[!stacked && styles.payAmount, dim]}>
              <Text variant="hint" style={start}>
                {t('cart.subtotal')}
              </Text>
              <Figure text={quote ? formatDT(quote.subtotal - quote.discount) : '—'} align={rtl ? 'right' : 'left'} style={[styles.payFigure, { fontFamily: familyFor('headingStrong', rtl) }]} />
            </Animated.View>
            <Key
              accessibilityState={{ disabled: shut, busy: wanted }}
              off={shut}
              held={wanted}
              radius={Radius.pill}
              onPress={() => (stale ? setWanted(true) : checkout())}
              style={!stacked && styles.goRoom}
              face={[styles.go, row]}
            >
              <Text grow={1.35} style={[styles.goText, { fontFamily: familyFor('display', rtl) }, shut && styles.goOff]}>{t('cart.go')}</Text>
              <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={20} color={shut ? C.textFaint : C.onAccent} />
            </Key>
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
  // Another basket is another question. Until it is answered, what was said of the last one stays: a part taken out does not empty the page under it.
  const [last, setLast] = useState<{ engineId: string | undefined; parts: Product[] } | null>(null);
  if (together.status === 'loaded' && last?.parts !== together.data) setLast({ engineId, parts: together.data });
  const parts = together.status === 'loaded' ? together.data : last?.engineId === engineId ? (last?.parts ?? []) : [];
  const inCart = new Set(items.map((i) => i.productId));
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of [...(suggestion ? [suggestion] : []), ...parts]) {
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
  const dim = useDim(stale);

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
                <Animated.View style={[styles.linePriceRoom, dim]}>
                  <Figure text={line ? formatDT(line.lineTotal) : '—'} align={rtl ? 'right' : 'left'} style={[styles.linePrice, { fontFamily: familyFor('headingStrong', rtl) }]} />
                </Animated.View>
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
 * One drawing that is also the way in: the basket, with the shop's best
 * filled families round it (ui/basket-scene). Then the one gold button — the
 * parts that fit the car in the garage, or the car to choose first — and the
 * search. Last, what was looked at before. All of it from what the shop
 * holds; nothing is suggested that it does not have.
 *
 * With a larger text setting the families stand in a row of their own under
 * the basket: their names need more room than there is round it.
 */
function EmptyCart({ bottom }: { bottom: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roomy = useTextScale() <= 1.2;
  const seen = useRecentParts((s) => s.ids.length > 1);
  const active = useGarage((s) => s.active);
  const load = useCallback((signal: AbortSignal) => catalogueApi.families(signal), []);
  const families = useResource(load);
  const top = families.status === 'loaded' ? [...families.data].sort((a, b) => b.productCount - a.productCount).slice(0, roomy ? SCENE_HOLDS : 8) : [];
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const scene = Math.min(width, EMPTY_WIDTH) - Spacing.three * 2;
  const open = (f: Family) => router.push({ pathname: '/famille/[family]', params: { family: f.slug, familyName: f.name } });
  const car = active ? `${active.makeName} ${active.modelName}` : null;

  return (
    <ScrollView style={styles.emptyRoot} contentContainerStyle={{ paddingBottom: bottom }}>
      <View style={styles.emptyColumn}>
        {roomy ? (
          // What was looked at before shows its head over the tab bar; without it the drawing has that room.
          <BasketScene width={scene} room={seen ? 0 : height - insets.top - bottom - UNDER_SCENE} families={top} />
        ) : (
          <View style={styles.centre}>
            <BasketArt width={Math.min(200, scene * 0.6)} />
          </View>
        )}
        <Text accessibilityRole="header" style={[styles.emptyTitle, { fontFamily: familyFor('headingStrong', rtl) }]}>
          {t('cart.empty')}
        </Text>

        <Key
          radius={33}
          accessibilityLabel={car ? `${t('look.bento.parts')}, ${car}` : t('home.chooseCar')}
          onPress={() => (active ? router.push({ pathname: '/pieces-compatibles', params: { engine: active.engineId } }) : router.push('/garage/ajouter'))}
          face={[styles.forCar, row]}
          testID="cart-for-car"
        >
          {active ? (
            <MakeLogo name={active.makeName} slug={active.makeSlug} size={42} lifted={false} style={styles.badge} />
          ) : (
            <View style={styles.carDisc}>
              <NavCar size={24} color={C.onAccent} />
            </View>
          )}
          <View style={styles.flexText}>
            <Text style={[styles.forCarTitle, align, { fontFamily: familyFor('display', rtl) }]}>{t(active ? 'look.bento.parts' : 'home.chooseCar')}</Text>
            <Text style={[styles.forCarLine, align, { fontFamily: familyFor('bodyMedium', rtl) }]}>{car ?? t('garage.emptyWhy')}</Text>
          </View>
          <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.onAccent} />
        </Key>
        <SearchLauncher />
      </View>

      {!roomy && top.length ? (
        <Rail contentContainerStyle={[styles.families, row]}>
          {top.map((f) => (
            <PressScale key={f.id} accessibilityRole="button" accessibilityLabel={`${f.name}, ${t('catalog.partCount', { n: f.productCount })}`} onPress={() => open(f)} style={styles.family} scaleTo={0.94}>
              <View style={[styles.familyDisc, f.imageUrl ? styles.plate : null]}>
                <PartImage slug={f.slug} imageUrl={f.imageUrl} size={f.imageUrl ? 51 : 45} label={f.name} drawn />
              </View>
              <FamilyName name={f.name} room={FAMILY_ROOM} style={styles.familyName} />
            </PressScale>
          ))}
        </Rail>
      ) : null}
      <View style={styles.seen}>
        <RecentParts />
      </View>
    </ScrollView>
  );
}

/** The page's own header, the title, the button, the search and what is between them. */
const UNDER_SCENE = 248;
/** On a tablet the scene keeps a phone's proportions. */
const EMPTY_WIDTH = 480;
/** One family's width in the row, with a larger text setting. */
const FAMILY_ROOM = 122;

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
  goRoom: { flex: 1.3 },
  go: { minHeight: Tap.primary, gap: Spacing.one, paddingHorizontal: Spacing.four },
  goOff: { color: C.textFaint },
  goText: { fontSize: 17, lineHeight: 22, color: C.onAccent },
  emptyRoot: { flex: 1, backgroundColor: C.background },
  seen: { paddingTop: Spacing.five },
  emptyColumn: { width: '100%', maxWidth: EMPTY_WIDTH, alignSelf: 'center', paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: 12 },
  centre: { alignItems: 'center' },
  emptyTitle: { fontSize: 23, lineHeight: 30, letterSpacing: -0.3, color: C.text, textAlign: 'center', marginTop: Spacing.one, marginBottom: Spacing.two },
  forCar: { gap: 12, minHeight: 66, paddingVertical: Spacing.two, paddingHorizontal: 12 },
  badge: { borderWidth: 0 },
  carDisc: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' },
  forCarTitle: { fontSize: 16, lineHeight: 21, color: C.onAccent },
  forCarLine: { fontSize: 13, lineHeight: 18, color: C.onAccent, opacity: 0.72 },
  flexText: { flex: 1, minWidth: 0, gap: 1 },
  families: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.four },
  family: { width: FAMILY_ROOM, alignItems: 'center', gap: 6 },
  familyDisc: { width: 64, height: 64, borderRadius: 32, ...(dark ? studioDisc(C) : { backgroundColor: C.card }), alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...Elevation.resting },
  plate: { backgroundColor: C.plate, backgroundImage: 'none' },
  familyName: { textAlign: 'center' },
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
