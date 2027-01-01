import { Feather, FontAwesome } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle, type HostInstance } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, ZoomIn, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Product } from '@/api/catalogue';
import { productApi, type Compared, type ProductDetail } from '@/api/product';
import type { ShopSettings } from '@/api/shop';
import { Accordion } from '@/components/ui/accordion';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Button } from '@/components/ui/button';
import { Compare } from '@/components/ui/compare';
import { Mark } from '@/components/ui/mark';
import { PartImage } from '@/components/ui/part-image';
import { Price } from '@/components/ui/price';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Skeleton } from '@/components/ui/skeleton';
import { Empty, Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { API_BASE_URL } from '@/constants/config';
import { Border, Brand, familyFor, IconSize, MaxContentWidth, plate, Radius, Spacing, studio, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { feel } from '@/lib/haptics';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { useResource } from '@/hooks/use-resource';
import { useTicked } from '@/hooks/use-seen';
import { useShopSettings } from '@/hooks/use-shop-settings';
import { useToastAbove } from '@/hooks/use-toast-above';
import { shortCarName } from '@/lib/car-name';
import { fitState } from '@/lib/fit';
import { askedAbout, sharePart } from '@/lib/share-part';
import { formatDT, ltr, yearSpan } from '@/lib/format';
import { Spring } from '@/lib/motion';
import { useI18n } from '@/i18n/provider';
import { useGarage, vehicleLabel } from '@/store/garage';
import { track } from '@/services/analytics';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useCheckout } from '@/store/checkout';
import { delaySpan, deliveryDelay, estimateFor } from '@/lib/checkout';
import { estimateDays } from '@/lib/estimate-text';
import { whereIs } from '@/lib/where';
import { useRecentParts } from '@/store/recent-parts';
import { useCartCount } from '@/store/cart';
import { ProductTile } from '@/components/ui/product-tile';
import { Rail } from '@/components/ui/rail';
import { whatsappUrl } from '@/components/ui/shop-contact';
import { KEY_DEPTH } from '@/components/ui/key';
import { MakeLogo } from '@/components/ui/make-logo';
import { useVehicleLine } from '@/components/ui/vehicle-card';
import { StockAlert } from '@/components/ui/stock-alert';
import { useFlight } from '@/components/add-flight';
import { SYSTEM_TAB_BAR, tabBarFootprint } from '@/components/tab-bar';
import { OVERLAP, ProductHeading, ProductStage, ProductVeil, useStage } from './product-stage';

/** iOS 26 and later: the header's buttons are the system's own, in liquid glass (SystemIsland). */
const SYSTEM_GLASS = SYSTEM_TAB_BAR;

/** How wide those buttons are at rest. The drawn ones open after an add, and say so (`onWidth`). */
const ISLAND = SYSTEM_GLASS ? 152 : 137;

/**
 * Fiche produit.
 *
 * Top to bottom in the order a customer decides — the order the website's
 * own page settled on after its first version buried the price under a
 * paragraph of prose: the part, who made it, what it is, whether it fits
 * THEIR car, what it costs, whether the shop has it. Then the button, pinned
 * under the thumb. Everything else is real and is one tap away in a section
 * that says, closed, what it holds; then the others of its kind, side by side
 * (ui/compare).
 *
 * It opens on what the list that was tapped already said — the picture, the
 * name, the price, the verdict — and the shop's own answer takes its place a
 * moment later (api/product `glimpse`). There is no empty page to wait on.
 *
 * What is not here, because the shop has no data for it: a star rating, a
 * review count, a delivery date, a "best-seller" ribbon. The reference
 * design this screen was drawn from shows "4.6 (124 avis)"; this catalogue
 * has no review table, so the line is absent rather than invented.
 *
 * A part that does not fit the chosen car can still be bought — the fitment
 * data can be wrong, and a mechanic may know better — but not on one tap. It
 * asks first. That is the website's rule and the brief's: do not silently
 * allow it, and do not silently block it.
 */
export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useI18n();
  const active = useGarage((s) => s.active);
  const engineId = active?.engineId;

  // How far the page has gone, for all that moves with it: the stage, the header's veil, the name in it.
  const y = useSharedValue(0);
  const [island, setIsland] = useState(ISLAND);

  const load = useCallback((signal: AbortSignal) => productApi.bySlug(slug, engineId, signal), [slug, engineId]);
  const product = useResource(load);
  const settings = useShopSettings();
  const viewed = product.status === 'loaded' ? product.data : null;
  // Another car chosen here: the part is the same one, and only the verdict is asked again.
  const [kept, setKept] = useState<{ slug: string; engineId: string | undefined; detail: ProductDetail } | null>(null);
  if (viewed && kept?.detail !== viewed) setKept({ slug, engineId, detail: viewed });
  const before = kept?.slug === slug ? kept : null;
  const opening = useMemo(() => {
    const glimpse = productApi.glimpse(slug, engineId);
    return glimpse ? asDetail(glimpse) : null;
  }, [slug, engineId]);
  const shown = viewed ?? (product.status === 'loading' ? (before?.detail ?? opening) : null);
  // Once per opening of the page, when it first renders — not again on
  // every refetch (pull to refresh, a language switch, the refresh after an
  // add), which stamped a second "viewed" after the add and turned the
  // view → add funnel backwards.
  const tracked = useRef<string | null>(null);
  useEffect(() => {
    if (!viewed) return;
    const key = `${viewed.id}|${engineId ?? ''}`;
    if (tracked.current === key) return;
    tracked.current = key;
    useRecentParts.getState().add(viewed.id);
    const fit = fitState(viewed);
    track('product_viewed', { productId: viewed.id, slug: viewed.slug, brand: viewed.brand, price: viewed.price, family: viewed.familySlug, fit: fit ?? 'none' });
    if (engineId) track('compatibility_checked', { productId: viewed.id, engineId, verdict: viewed.fitment, fit: fit ?? 'none' });
  }, [viewed, engineId]);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          // The page runs under it: the part's studio light goes up to the clock.
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
          headerTitleAlign: 'left',
          headerBackground: () => <ProductVeil y={y} />,
          headerTitle: () => (shown ? <ProductHeading product={shown} y={y} buttons={island + Spacing.two * 2} /> : null),
          headerRight: SYSTEM_GLASS ? undefined : () => (shown ? <DrawnIsland product={shown} onWidth={setIsland} /> : null),
        }}
      />
      {SYSTEM_GLASS && shown ? <SystemIsland product={shown} /> : null}
      {shown ? (
        <ProductBody product={shown} pending={!viewed && !before} checking={!viewed && before !== null && before.engineId !== engineId} settings={settings.status === 'loaded' ? settings.data : null} y={y} />
      ) : product.status === 'failed' ? (
        <BelowHeader>
          {product.failure.kind === 'notFound' ? (
            <Empty title={t('product.goneTitle')} body={t('product.goneBody')} />
          ) : (
            <Failed failure={product.failure} onRetry={product.retry} />
          )}
        </BelowHeader>
      ) : (
        <ProductSkeleton y={y} />
      )}
    </>
  );
}

/** What a list says of a part, as its page takes it. What a list does not say is empty until the shop answers (`pending`). */
const asDetail = (part: Product): ProductDetail => ({
  ...part,
  description: '',
  gallery: part.imageUrl ? [part.imageUrl] : [],
  category: { name: '', slug: part.categorySlug },
  family: { name: '', slug: part.familySlug },
  axle: null,
  side: null,
  specs: [],
  oeGroups: [],
  aftermarketRefs: [],
  packContents: [],
  boughtTogether: [],
  compatibility: { total: 0, vehicles: [] },
  manufacturer: null,
  leadTime: null,
});

/** What the page says when there is no part to show: under the header, which it otherwise runs beneath. */
function BelowHeader({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  const { top } = useStage();
  return <View style={[styles.root, { paddingTop: top }]}>{children}</View>;
}

function ProductBody({
  product,
  pending,
  checking,
  settings,
  y,
}: {
  product: ProductDetail;
  /** Only what a list says of it is known yet. */
  pending: boolean;
  /** The verdict is being asked for another car. */
  checking: boolean;
  settings: ShopSettings | null;
  y: SharedValue<number>;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  // One delivery promise across the app: the delay the checkout will show,
  // for the governorate the customer last delivered to (lib/checkout). With
  // none known yet, both of the shop's delays, each with its area — never
  // the fast one alone, which the checkout would then contradict.
  const governorate = useCheckout((s) => s.details.governorate);
  const { t: tr, locale: trLocale } = useI18n();
  const delay = settings && governorate ? deliveryDelay(settings, governorate) : null;
  // With the shop's cut-off stated and the governorate known, a date:
  // "Livraison estimée : mardi 13 octobre" (lib/delivery-estimate).
  const estimate = settings && governorate ? estimateFor(settings, governorate) : null;
  const shipLine = !settings
    ? null
    : estimate
      ? tr('eta.line', { when: estimateDays(estimate, trLocale) })
      : delay
      ? tr('product.shipTo', { t: delay, g: governorate })
      : settings.delivery.grandTunis && settings.delivery.regions
        ? tr('product.shipBoth', { a: settings.delivery.grandTunis, b: settings.delivery.regions })
        : (settings.delivery.grandTunis ?? settings.delivery.regions)
          ? tr('product.shipIn', { t: (settings.delivery.grandTunis ?? settings.delivery.regions)! })
          : null;
  const shipShort = delay ?? (settings ? delaySpan(settings.delivery.grandTunis, settings.delivery.regions) : null);
  const { t, rtl } = useI18n();
  const router = useRouter();
  const addToCart = useAddToCart();
  const active = useGarage((s) => s.active);
  const [qty, setQty] = useState(1);
  const [confirming, setConfirming] = useState(false);
  // The verdict's reasons, opened from its (i).
  const [whyOpen, setWhyOpen] = useState(false);
  // The vehicles the part is listed for, opened inside the verdict itself
  // (the owner, October 2026) — no jump down the page to find them.
  const [fitsOpen, setFitsOpen] = useState(false);
  const insets = useSafeAreaInsets();
  // Under the header, which floats over the picture.
  const { refreshControl, gauge } = usePullRefresh(y, { top: insets.top + 44 });
  // In a tab's stack (components/tab-header) the button sits above the tab
  // bar; opened over the tabs (/piece, from an order) above the home bar.
  const inTabs = useSegments()[0] === '(tabs)';
  const bottom = inTabs ? tabBarFootprint(insets.bottom) : insets.bottom;

  // The purchase bar is pinned to the foot of the screen, always within
  // reach, and it does not change shape: "Ajouter au panier" stays "Ajouter
  // au panier". The basket is up top, in the island beside the camera (the
  // owner, October 2026: when the add button turned into "Voir le panier",
  // customers lost the way to the basket); the island says the add itself.
  const launch = useFlight((s) => s.launch);
  const addButton = useRef<HostInstance>(null);
  const picture = useRef<HostInstance>(null);
  const { width: screenWidth } = useWindowDimensions();
  const commit = () => {
    if (!addToCart(product, qty, { silent: true })) return;
    feel.done();
    setQty(1);
    // The part's own picture leaves the page for the basket up in the header
    // (components/add-flight); from the button once the page has covered it.
    const fallback = { x: screenWidth - 38, y: insets.top + (Platform.OS === 'ios' ? 22 : 28) };
    const fly = async () => {
      const cart = SYSTEM_GLASS ? null : await whereIs(cartSpot.current);
      const shown = await whereIs(picture.current);
      const button = await whereIs(addButton.current);
      const from = shown && shown.y + shown.height / 2 > insets.top + 90 ? shown : button && { x: button.x + button.width / 2 - 28, y: button.y + button.height / 2 - 28, width: 56, height: 56 };
      if (from) launch({ from, to: cart ? { x: cart.x + cart.width / 2, y: cart.y + cart.height / 2 } : fallback, small: 22, slug: product.familySlug, imageUrl: product.gallery[0] ? `${API_BASE_URL}${product.gallery[0]}` : null, confirm: SYSTEM_GLASS });
    };
    void fly();
  };

  const [barTall, setBarTall] = useState(0);
  useToastAbove(barTall);
  const buyable = product.availability !== 'UNAVAILABLE';
  // The quantity and the button side by side, the button on one line: the
  // whole phrase where it fits (with its icon where there is room for it),
  // "Ajouter" on the narrowest phones — the whole phrase always for a
  // screen reader.
  const barWidth = useWindowDimensions().width;
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  // Pressed while the verdict is on its way: it is answered with it, a moment later.
  const [wanted, setWanted] = useState(false);
  const add = () => {
    if (checking) return setWanted(true);
    setWanted(false);
    if (product.fitment === 'DOES_NOT_FIT') {
      setConfirming(true);
      return;
    }
    commit();
  };
  useEffect(() => {
    // Once, when the answer it was waiting for is there.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wanted && !checking) add();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, checking]);

  // The others of its kind: the one that fits when this one does not, and the table to weigh them on.
  const engineId = active?.engineId;
  const loadOthers = useCallback((signal: AbortSignal): Promise<Compared[]> => (pending ? Promise.resolve([]) : productApi.compare(product.slug, engineId, signal)), [pending, product.slug, engineId]);
  const others = useResource(loadOthers);
  const parts = others.status === 'loaded' ? others.data : [];
  const instead = product.fitment === 'DOES_NOT_FIT' ? parts.slice(1).find((p) => p.fitment === 'FITS') : undefined;

  const position = [
    product.axle ? t(`axle.${product.axle}`) : null,
    product.side ? t(`side.${product.side}`) : null,
  ].filter(Boolean) as string[];

  const specRows = [
    ...(position.length ? [{ label: t('product.position'), value: position.join(' · ') }] : []),
    ...product.specs,
  ];

  const carName = useGarage((s) => shortCarName(s.active, s.vehicles));
  const engineLine = active ? ltr(active.engineName) : '';
  // Incompatible is a neutral panel with a red mark, not a red alarm: the
  // part is fine, it is just not listed for this car — and here is why.
  const fit =
    product.fitment === 'FITS'
      ? { icon: 'check-circle' as const, fg: C.success, titleTone: C.success, bg: C.successSurface, text: t('product.fitsYour', { car: carName }), why: [engineLine, t('look.fitGuarantee')].filter(Boolean).join(' · ') }
      : product.fitment === 'DOES_NOT_FIT'
        ? {
            icon: 'x-circle' as const,
            fg: C.danger,
            titleTone: C.text,
            bg: C.surface,
            text: t('product.notYour', { car: carName }),
            why:
              product.fitmentReason === 'WRONG_FUEL'
                ? t('look.whyFuel', { car: carName })
                : product.compatibility.total > 0
                  ? t('look.whyNot', { n: product.compatibility.total, car: carName })
                  : t('look.whyNotNone'),
          }
        : product.fitment === 'UNKNOWN' && fitState(product) === 'LIKELY'
          ? {
              icon: 'help-circle' as const,
              fg: C.cautionText,
              titleTone: C.cautionText,
              bg: C.cautionSurface,
              text: t('fit.likely'),
              why: product.fitmentReason === 'SAME_ENGINE_CODE' ? t('look.unknownSameEngine', { car: carName }) : t('look.likelyDerived', { car: carName }),
            }
          : product.fitment === 'UNKNOWN'
            ? { icon: 'search' as const, fg: C.textMuted, titleTone: C.text, bg: C.card, text: t('fit.unknown'), why: `${t('look.unknownWhy', { car: carName })} ${t('product.unknownNote')}` }
            : { icon: 'info' as const, fg: C.text, titleTone: C.text, bg: C.card, text: t('look.chooseToCheck'), why: null };

  // Why, once the shop has said it: a list knows the verdict and not its reasons.
  const why = pending ? null : fit.why;

  const refCount = product.oeGroups.reduce((n, g) => n + g.refs.length, 0) + product.aftermarketRefs.length;

  const stock =
    product.availability === 'IN_STOCK'
      ? {
          icon: 'check' as const,
          tone: C.success,
          // In stock, without a count: the owner's rule.
          label: t('stock.inStock'),
          detail: null,
        }
      : product.availability === 'ON_ORDER'
        ? {
            icon: 'clock' as const,
            tone: C.cautionText,
            label: t('stock.onOrder'),
            // Named only when the shop has named it. Without the setting the
            // line says the part is ordered in and stops there.
            detail: product.leadTime ? `${t('product.onOrderDetail')} · ${product.leadTime}` : t('product.onOrderDetail'),
          }
        : { icon: 'slash' as const, tone: C.textFaint, label: t('stock.unavailable'), detail: t('product.unavailableDetail') };

  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: BAR_HEIGHT + bottom + Spacing.four }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <ProductStage product={product} y={y} picture={picture}>
          <ShoppingFor />
        </ProductStage>
        <View style={styles.sheet}>
          <View style={styles.column}>

            {/* The maker's logo, then the name — the reference's order. */}
            <View style={styles.identity}>
              {product.brand ? <BrandLogo name={product.brand} /> : null}
              <Text style={[styles.name, { fontFamily: familyFor('heading', rtl) }]}>{product.name}</Text>
              <View style={[styles.refRow, row]}>
                <Text variant="hint" selectable>
                  {t('product.ref', { sku: product.sku })}
                </Text>
                {position.map((p) => (
                  <View key={p} style={styles.tag}>
                    <Text variant="hint" tone={C.text}>
                      {p}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={[styles.priceRow, row]}>
              <Text style={[styles.price, { fontFamily: familyFor('headingStrong', rtl) }]}>{formatDT(product.price)}</Text>
              {product.compareAtPrice !== null && product.compareAtPrice > product.price ? (
                <>
                  <Text variant="hint" tone={C.textFaint} style={styles.struck}>
                    {formatDT(product.compareAtPrice)}
                  </Text>
                  {/* The shop's own reference price, never an invented "was". */}
                  <Text style={[styles.saveText, { fontFamily: familyFor('bodySemi', rtl) }]}>
                    {t('product.save', { amount: formatDT(product.compareAtPrice - product.price) })}
                  </Text>
                </>
              ) : null}
            </View>
            <View style={[styles.stock, row]}>
              <View style={[styles.dot, { backgroundColor: stock.tone }]} />
              <Text variant="hint" tone={stock.tone} style={styles.noShrink}>
                {stock.label}
              </Text>
              {buyable && shipLine ? <Text variant="hint" style={styles.shrink}>{`·  ${shipLine}`}</Text> : null}
            </View>
            {stock.detail ? <Text variant="hint">{stock.detail}</Text> : null}
            {/* Not on the shelf: one push the day it is (phones with push only). */}
            {product.availability !== 'IN_STOCK' ? <StockAlert slug={product.slug} /> : null}

            {/* The verdict against their car, on one line. Why — the shop's
                own reasons — opens under it from the (i), so the price and the
                button stay the loudest things here. Under it, what can be done
                about it: one press each. */}
            {checking ? (
              <Skeleton style={{ height: 52, marginTop: 12, borderRadius: Radius.tile }} />
            ) : (
              <View style={[styles.fitBlock, { backgroundColor: fit.bg }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={why ? { expanded: whyOpen } : undefined}
                  accessibilityHint={why ? t('product.fitWhy') : undefined}
                  disabled={!why}
                  onPress={() => setWhyOpen((v) => !v)}
                  testID="fit-info"
                  style={[row, styles.fitHead]}
                >
                  <Feather name={fit.icon} size={20} color={fit.fg} />
                  <Text style={[styles.fitTitle, styles.flex, { fontFamily: familyFor('bodySemi', rtl), color: fit.titleTone, textAlign: rtl ? 'right' : 'left' }]}>{fit.text}</Text>
                  {why ? <Feather name={whyOpen ? 'x' : 'info'} size={20} color={C.textMuted} /> : null}
                </Pressable>
                {whyOpen && why ? (
                  <Text variant="hint" tone={C.textMuted} style={[styles.fitWhy, { textAlign: rtl ? 'right' : 'left' }]}>
                    {why}
                  </Text>
                ) : null}
                {instead ? <Instead part={instead} car={carName} /> : null}
                {product.fitment === null ? (
                  <Button label={t('look.changeVehicle')} icon="plus" variant="secondary" onPress={() => router.push('/garage/ajouter')} style={styles.fitButton} />
                ) : null}
                <View style={[row, styles.fitActions]}>
                  {product.fitment === 'DOES_NOT_FIT' && active ? (
                    // The way out of a part that does not fit is the parts of
                    // the same kind that do — for this car, compatible first.
                    <FitAction icon="grid" label={t('look.seeFitsMine', { make: active.makeName })} on={fit.bg} onPress={() => router.push({ pathname: '/famille/[family]', params: { family: product.familySlug } })} />
                  ) : null}
                  {product.fitment === 'UNKNOWN' ? (
                    <FitAction icon="message-circle" label={t('expert.askShop')} on={fit.bg} onPress={() => router.push({ pathname: '/demande', params: askedAbout(product) })} />
                  ) : null}
                  {product.fitment === 'UNKNOWN' && settings?.contact.whatsapp ? (
                    // A quiet one with the green mark, not a green button: the
                    // question is a side door, the basket is the way on.
                    <FitAction
                      icon="whatsapp"
                      label="WhatsApp"
                      spoken={t('help.whatsapp')}
                      on={fit.bg}
                      onPress={() => {
                        track('whatsapp_opened', { from: 'to_check', sku: product.sku });
                        track('fitment_question_sent', { productId: product.id, sku: product.sku, channel: 'whatsapp' });
                        const text = t('product.whatsappCheck', { name: product.name, sku: product.sku, car: vehicleLabel(active) ?? '' });
                        void Linking.openURL(whatsappUrl(settings.contact.whatsapp!, text)).catch(() => undefined);
                      }}
                    />
                  ) : null}
                  {product.compatibility.total > 0 ? (
                    <FitAction label={t('look.seeFits')} expanded={fitsOpen} on={fit.bg} onPress={() => setFitsOpen((v) => !v)} testID="fit-vehicles-toggle" />
                  ) : null}
                </View>
                {fitsOpen && product.compatibility.total > 0 ? (
                  <View style={styles.fitList} testID="fit-vehicles">
                    <Compatibility product={product} activeEngineId={active?.engineId} />
                  </View>
                ) : null}
              </View>
            )}

              {/* Three facts, each the shop's own: its delay, its warranty, its
                return window. */}
            {/* The whole row opens "Retours et garantie": what each promise
                means, and how to use it. */}
            {settings ? (
              <Pressable
                accessibilityRole="link"
                accessibilityHint={t('returns.policy')}
                onPress={() => router.push('/garanties')}
                style={({ pressed }) => [styles.facts, row, pressed && styles.factsPressed]}
              >
                <Fact icon="truck" title={t('product.deliveryShort')} value={shipShort ?? t('product.cod')} />
                <View style={styles.factRule} />
                <Fact icon="shield" title={t('product.warrantyShort')} value={t('product.months', { n: settings.warrantyMonths })} />
                <View style={styles.factRule} />
                <Fact icon="rotate-ccw" title={t('product.returnShort')} value={t('product.days', { n: settings.returnDays })} />
              </Pressable>
            ) : null}

            {pending ? (
              <View style={[styles.sections, styles.sectionsWaiting]}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} style={{ height: 16, width: `${[44, 58, 36][i]}%`, borderRadius: 8 }} />
                ))}
              </View>
            ) : (
            <View style={styles.sections}>
              <View style={styles.sectionsIn}>
              {product.description ? (
                <Accordion title={t('product.description')}>
                  <Text variant="body" selectable>
                    {product.description}
                  </Text>
                </Accordion>
              ) : null}

              {specRows.length ? (
                <Accordion title={t('product.specsLong')}>
                  {specRows.map((r) => (
                    <KeyValue key={r.label} label={r.label} value={r.value} />
                  ))}
                </Accordion>
              ) : null}

              <Accordion
                title={t('product.compat')}
                summary={
                  product.compatibility.total
                    ? t('product.compatCount', { n: product.compatibility.total })
                    : t('fit.unknownShort')
                }
              >
                <Compatibility product={product} activeEngineId={active?.engineId} />
              </Accordion>

              {refCount ? (
                <Accordion title={t('product.oemLong')}>
                  {product.oeGroups.length ? (
                    <View style={styles.refGroup}>
                      <Text variant="label">{t('product.oem')}</Text>
                      {product.oeGroups.map((g) => (
                        <KeyValue key={g.owner || '—'} label={g.owner || '—'} value={g.refs.map((r) => r.raw).join('  ·  ')} mono />
                      ))}
                    </View>
                  ) : null}
                  {product.aftermarketRefs.length ? (
                    <View style={styles.refGroup}>
                      <Text variant="label">{t('product.aftermarket')}</Text>
                      {product.aftermarketRefs.map((r) => (
                        <KeyValue key={`${r.brand}-${r.raw}`} label={r.brand || '—'} value={r.raw} mono />
                      ))}
                    </View>
                  ) : null}
                </Accordion>
              ) : null}

              {product.packContents.length ? (
                <Accordion title={t('product.pack')} initiallyOpen>
                  {product.packContents.map((p) => (
                    <Pressable
                      key={p.slug}
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/produit/[slug]', params: { slug: p.slug } })}
                      style={({ pressed }) => [styles.packRow, row, pressed && styles.pressed]}
                    >
                      <Text variant="body" style={styles.flex} numberOfLines={2}>
                        {p.name}
                      </Text>
                      <Text variant="hint" tone={C.text}>
                        {formatDT(p.price)}
                      </Text>
                    </Pressable>
                  ))}
                </Accordion>
              ) : null}

              {product.manufacturer ? (
                <Accordion title={t('product.manufacturer')}>
                  {[product.manufacturer.legalName, product.manufacturer.address, product.manufacturer.phone, product.manufacturer.email, product.manufacturer.website]
                    .filter(Boolean)
                    .map((line) => (
                      <Text key={line} variant="body" selectable>
                        {line}
                      </Text>
                    ))}
                </Accordion>
              ) : null}
              </View>
            </View>
            )}

            {parts.length > 1 ? (
              <View style={styles.together}>
                <Text style={[styles.togetherTitle, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('compare.title')}</Text>
                <Compare parts={parts} />
              </View>
            ) : null}

            {product.boughtTogether.length > 0 ? (
              <View style={styles.together}>
                <Text style={[styles.togetherTitle, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>
                  {t('product.boughtTogether')}
                </Text>
                <Rail contentContainerStyle={[styles.togetherRow, row]}>
                  {product.boughtTogether.map((p) => (
                    <View key={p.id} style={styles.togetherTile}>
                      <ProductTile product={p} />
                    </View>
                  ))}
                </Rail>
              </View>
            ) : null}
          </View>
        </View>
      </Animated.ScrollView>
      {gauge}

      <View onLayout={(e) => setBarTall(Math.round(e.nativeEvent.layout.height))} style={[styles.bar, { paddingBottom: bottom + Spacing.three }]}>
        <View style={[styles.barInner, row]}>
          {!buyable ? (
            <Button label={t('stock.unavailable')} onPress={() => undefined} disabled style={styles.flex} />
          ) : (
            <>
              {/* As tall as the key's face, and level with it. */}
              <View style={styles.qty}>
                <QuantityStepper value={qty} onChange={setQty} />
              </View>
              <View ref={addButton} collapsable={false} style={styles.flex}>
                <Button
                  label={barWidth >= 370 ? t('product.add') : t('product.addShort')}
                  accessibilityLabel={t('product.add')}
                  icon={barWidth >= 420 || barWidth < 370 ? 'shopping-cart' : undefined}
                  onPress={add}
                />
              </View>
            </>
          )}
        </View>
      </View>

      <BottomSheet visible={confirming} onClose={() => setConfirming(false)} title={t('product.mismatchTitle')}>
        <View style={styles.sheetBody}>
          <Text variant="body">{t('product.mismatchBody', { vehicle: ltr(vehicleLabel(active) ?? '') })}</Text>
          <Button
            label={t('product.addAnyway')}
            variant="secondary"
            onPress={() => {
              setConfirming(false);
              commit();
            }}
          />
          <Button label={t('garage.cancel')} onPress={() => setConfirming(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

function Compatibility({ product, activeEngineId }: { product: ProductDetail; activeEngineId?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const { vehicles, total } = product.compatibility;

  if (total === 0) return <Text variant="body">{t('product.compatNone')}</Text>;

  return (
    <View style={styles.compat}>
      {vehicles.map((v) => {
        const mine = v.engineId === activeEngineId;
        const years = yearSpan(v.yearFrom, v.yearTo, t);
        const meta = [v.fuel, v.powerHp ? t('common.power', { hp: v.powerHp }) : null, v.engineCode, years && ltr(years)]
          .filter(Boolean)
          .join(' · ');
        return (
          <View key={v.engineId} style={[styles.vehicleRow, { flexDirection: rtl ? 'row-reverse' : 'row' }, mine && styles.vehicleMine]}>
            {/* A green tick only for a row the shop recorded. An inferred row
                for THEIR engine is a lead, and the page above says "à
                confirmer" about it — the two must never disagree. */}
            <Feather
              name={mine ? (v.derived ? 'help-circle' : 'check-circle') : 'circle'}
              size={IconSize.small}
              color={mine ? (v.derived ? C.cautionText : C.success) : C.textFaint}
            />
            <View style={styles.flex}>
              <Text variant="body" tone={C.text}>
                {`${v.make} ${v.model} · ${v.engine}`}
              </Text>
              {meta || mine || v.derived ? (
                <Text variant="hint">
                  {[mine ? t('product.compatYours') : null, meta || null, v.derived ? t('product.compatDerived') : null]
                    .filter(Boolean)
                    .join(' — ')}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
      {total > vehicles.length ? <Text variant="hint">{t('product.compatMore', { n: total - vehicles.length })}</Text> : null}
    </View>
  );
}

/** Something to do about the verdict: a small pill on its panel, as tall as a finger all the same. */
function FitAction({
  icon,
  label,
  spoken,
  on,
  expanded,
  onPress,
  testID,
}: {
  icon?: React.ComponentProps<typeof Feather>['name'] | 'whatsapp';
  label: string;
  spoken?: string;
  /** The panel's own colour: the pill is a step away from it. */
  on: string;
  /** It opens something under it: whether it has. */
  expanded?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken} accessibilityState={expanded === undefined ? undefined : { expanded }} aria-expanded={expanded} onPress={onPress} style={styles.fitAction} testID={testID}>
      {({ pressed }) => (
        <View style={[styles.fitPill, { flexDirection: rtl ? 'row-reverse' : 'row', backgroundColor: pressed ? C.surfacePressed : on === C.card ? C.surface : C.raised }]}>
          {icon === 'whatsapp' ? <FontAwesome name="whatsapp" size={16} color={C.success} /> : icon ? <Feather name={icon} size={14} color={C.textMuted} /> : null}
          <Text style={[styles.fitPillText, { fontFamily: familyFor('bodyMedium', rtl) }]}>{label}</Text>
          {expanded === undefined ? null : <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={C.textMuted} />}
        </View>
      )}
    </Pressable>
  );
}

/** This one does not fit their car and that one does: the answer, where the question is. */
function Instead({ part, car }: { part: Compared; car: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const engineId = useGarage((s) => s.active?.engineId);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('compare.fitsInstead', { car })} : ${part.name}, ${formatDT(part.price)}`}
      onPressIn={() => productApi.prefetch(part, engineId)}
      onPress={() => {
        track('compare_used', { action: 'open', productId: part.id });
        router.push({ pathname: '/produit/[slug]', params: { slug: part.slug } });
      }}
      style={({ pressed }) => [styles.instead, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && { backgroundColor: C.surfacePressed }]}
      testID="fit-instead"
    >
      <View style={[styles.insteadArt, part.imageUrl ? styles.photo : null]}>
        <PartImage slug={part.familySlug} imageUrl={part.imageUrl} size={part.imageUrl ? 48 : 42} />
      </View>
      <View style={styles.flex}>
        <View style={[styles.insteadFit, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Feather name="check-circle" size={13} color={C.success} />
          <Text variant="hint" tone={C.success} style={styles.shrink}>
            {t('compare.fitsInstead', { car })}
          </Text>
        </View>
        <Text style={[styles.insteadName, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{part.name}</Text>
        <Price value={part.price} compareAt={part.compareAtPrice} />
      </View>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
    </Pressable>
  );
}

/**
 * The drawn island's basket, where a part added on this page flies to
 * (components/add-flight). One product page is in front at a time; a page
 * leaving clears it only if it is still its own.
 */
const cartSpot: { current: HostInstance | null } = { current: null };

/**
 * The basket's count, and whether a part went in a moment ago: the island
 * says "Ajouté" for two seconds after each add, then closes again.
 */
function useJustAdded() {
  const count = useCartCount();
  const [added, setAdded] = useState(false);
  const last = useRef(count);
  useEffect(() => {
    if (count > last.current) {
      setAdded(true);
      const timer = setTimeout(() => setAdded(false), 2200);
      last.current = count;
      return () => clearTimeout(timer);
    }
    last.current = count;
  }, [count]);
  return { count, added };
}

/**
 * The top right of the page: the camera (a photo of the old part to the
 * shop), sharing, and the basket with its count — one capsule of glass, the
 * basket one tap from every part (the owner, October 2026).
 *
 * On iOS 26 and later the three are the navigation bar's own buttons
 * (`Stack.Toolbar`): UIKit sets them in one shared capsule of liquid glass,
 * the material of the system's tab bar, with SF Symbols, the bar's own
 * badge, and the press, the light and the motion iOS gives every app. After
 * an add the basket turns to a tick for two seconds, VoiceOver says
 * "Ajouté", and the badge counts on.
 */
function SystemIsland({ product }: { product: ProductDetail }) {
  const { t } = useI18n();
  const router = useRouter();
  const { count, added } = useJustAdded();
  useEffect(() => {
    if (added) AccessibilityInfo.announceForAccessibility(t('look.islandAdded'));
  }, [added, t]);
  // Listed left to right; in Arabic UIKit mirrors the bar itself.
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon="camera"
        accessibilityLabel={t('search.sendPhoto')}
        onPress={() => router.push({ pathname: '/demande', params: { photo: '1', ...askedAbout(product) } })}
      />
      <Stack.Toolbar.Button icon="square.and.arrow.up" accessibilityLabel={t('product.share')} onPress={() => sharePart(product)} />
      <Stack.Toolbar.Button
        accessibilityLabel={count > 0 ? `${t('look.cartButton')}, ${t('look.viewCartN', { n: count })}` : t('look.cartButton')}
        onPress={() => router.navigate('/panier')}
      >
        <Stack.Toolbar.Icon sf={added ? 'checkmark' : 'cart'} />
        {count > 0 ? (
          // The shop's red with white figures, as the system's tab bar draws its badge.
          <Stack.Toolbar.Badge style={{ backgroundColor: Brand.red600, color: Brand.white }}>{count > 99 ? '99+' : String(count)}</Stack.Toolbar.Badge>
        ) : null}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}

/**
 * The same capsule where the phone has no liquid glass — Android, the web,
 * iOS before 26 — drawn as the drawn tab bar is (components/tab-bar): frosted
 * glass, a hairline of light round its edge, navy icons, and under the
 * finger a lens of white glass that swells in and settles out. Dynamic, as
 * an island is: after an add it opens to "✓ Ajouté" beside the basket for
 * two seconds and closes again.
 */
function DrawnIsland({ product, onWidth }: { product: ProductDetail; onWidth: (width: number) => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const { count, added } = useJustAdded();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  return (
    <Animated.View
      layout={LinearTransition.springify(Spring.smooth.duration).dampingRatio(0.86).reduceMotion(ReduceMotion.System)}
      onLayout={(e) => onWidth(Math.ceil(e.nativeEvent.layout.width))}
      style={[styles.island, row]}
      testID="product-island"
    >
      <IslandButton
        accessibilityLabel={t('search.sendPhoto')}
        onPress={() => router.push({ pathname: '/demande', params: { photo: '1', ...askedAbout(product) } })}
        style={styles.islandBtn}
      >
        <Feather name="camera" size={19} color={C.text} />
      </IslandButton>
      <IslandButton accessibilityLabel={t('product.share')} onPress={() => sharePart(product)} style={styles.islandBtn}>
        <Feather name="share" size={19} color={C.text} />
      </IslandButton>
      <IslandButton
        accessibilityLabel={count > 0 ? `${t('look.cartButton')}, ${t('look.viewCartN', { n: count })}` : t('look.cartButton')}
        onPress={() => router.navigate('/panier')}
        style={[styles.islandCart, row]}
        testID="product-cart-button"
      >
        {added ? (
          <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.System)} style={[styles.islandAdded, row]}>
            <Feather name="check" size={15} color={C.success} />
            <Text accessibilityLiveRegion="polite" style={[styles.islandAddedText, { fontFamily: familyFor('bodySemi', rtl) }]}>
              {t('look.islandAdded')}
            </Text>
          </Animated.View>
        ) : null}
        <View
          collapsable={false}
          ref={(node) => {
            cartSpot.current = node;
            return () => {
              if (cartSpot.current === node) cartSpot.current = null;
            };
          }}
        >
          <Feather name="shopping-cart" size={19} color={C.text} />
          {count > 0 ? (
            <Animated.View key={count} entering={ZoomIn.springify(Spring.bouncy.duration).dampingRatio(Spring.bouncy.dampingRatio).reduceMotion(ReduceMotion.System)} style={[styles.islandBadge, rtl ? { left: -10 } : { right: -10 }]}>
              <Text style={[styles.islandBadgeText, { fontFamily: familyFor('headingStrong', false) }]}>{count > 99 ? '99+' : String(count)}</Text>
            </Animated.View>
          ) : null}
        </View>
      </IslandButton>
    </Animated.View>
  );
}

/** One of the island's buttons: the lens of glass swells under the finger and settles when it lifts. */
function IslandButton({
  accessibilityLabel,
  onPress,
  style,
  testID,
  children,
}: {
  accessibilityLabel: string;
  onPress: () => void;
  style: StyleProp<ViewStyle>;
  testID?: string;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  const press = useSharedValue(0);
  const lens = useAnimatedStyle(() => ({ opacity: press.get(), transform: [{ scale: 0.82 + 0.18 * press.get() }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => {
        press.set(withSpring(1, Spring.press));
      }}
      onPressOut={() => {
        press.set(withSpring(0, Spring.smooth));
      }}
      style={style}
      testID={testID}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.islandLens, lens]} />
      {children}
    </Pressable>
  );
}

function Fact({ icon, title, value }: { icon: React.ComponentProps<typeof Feather>['name']; title: string; value: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.fact}>
      <Feather name={icon} size={IconSize.medium} color={C.textMuted} />
      <Text variant="hint" tone={C.text} style={styles.factText}>
        {title}
      </Text>
      <Text variant="hint" style={styles.factText}>
        {value}
      </Text>
    </View>
  );
}

function KeyValue({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={[styles.kv, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Text variant="hint" style={styles.kvLabel}>
        {label}
      </Text>
      <Text variant="body" selectable style={[styles.kvValue, mono && styles.mono]}>
        {value}
      </Text>
    </View>
  );
}

/** It stands over the part, in a room of its own height (product-stage): two lines, and no more, at any text setting. */
const CAR_GROWS = 1.25;

/**
 * Which car this page is judged against, said before anything else — the
 * maker's mark, the model and engine, and "Changer". Changing happens here:
 * a sheet with the cars in the garage, and the verdict on this page follows
 * the one picked (the page reloads for that engine). A car not yet in the
 * garage still needs the picker, so that one row leaves the page.
 */
function ShoppingFor() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const active = useGarage((s) => s.active);
  const vehicles = useGarage((s) => s.vehicles);
  const setActive = useGarage((s) => s.setActive);
  const isFull = useGarage((s) => s.isFull);
  const line = useVehicleLine();
  const [open, setOpen] = useState(false);
  const [chosen, choose] = useTicked(active?.engineId, (engineId) => {
    if (engineId && engineId !== active?.engineId) setActive(engineId);
    setOpen(false);
  });
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const start = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={active ? `${t('look.forVehicle', { car: `${active.makeName} ${active.modelName}` })}, ${t('home.change')}` : t('look.noVehicleLine')}
        onPress={() => (vehicles.length ? setOpen(true) : router.push('/garage/ajouter'))}
        style={({ pressed }) => [styles.forCar, row, pressed && { backgroundColor: C.surfacePressed }]}
      >
        {active ? (
          <MakeLogo name={active.makeName} slug={active.makeSlug} size={32} lifted={false} />
        ) : (
          <Feather name="help-circle" size={IconSize.large} color={C.textMuted} />
        )}
        <View style={[styles.forCarText, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
          <Text variant="hint" numberOfLines={1} maxFontSizeMultiplier={CAR_GROWS}>{active ? t('product.shoppingFor') : t('look.noVehicleLine')}</Text>
          {active ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={CAR_GROWS} style={[styles.forCarName, { fontFamily: familyFor('bodySemi', rtl) }]}>
              {/* The maker's mark says the make; the model and engine fit the line. */}
              {ltr([active.modelName, line(active)].filter(Boolean).join(' · '))}
            </Text>
          ) : null}
        </View>
        <Text maxFontSizeMultiplier={CAR_GROWS} style={[styles.forCarAction, { fontFamily: familyFor('bodySemi', rtl) }]}>{active ? t('home.change') : t('look.choose')}</Text>
      </Pressable>

      <BottomSheet scrolls visible={open} onClose={() => setOpen(false)} title={t('look.myVehiclesTitle')}>
        <ScrollView style={styles.carList}>
          {vehicles.map((v) => {
            const on = v.engineId === chosen;
            return (
              <Pressable
                key={v.engineId}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                onPress={() => {
                  feel.tick();
                  choose(v.engineId);
                }}
                style={({ pressed }) => [styles.carRow, row, on && styles.carRowOn, pressed && { backgroundColor: C.surface }]}
              >
                <MakeLogo name={v.makeName} slug={v.makeSlug} size={36} lifted={false} />
                <View style={styles.forCarText}>
                  <Text numberOfLines={1} style={[styles.forCarName, start, { fontFamily: familyFor('bodySemi', rtl) }]}>
                    {ltr(`${v.makeName} ${v.modelName}`)}
                  </Text>
                  <Text variant="hint" numberOfLines={1} style={start}>
                    {line(v)}
                  </Text>
                </View>
                <Mark on={on} />
              </Pressable>
            );
          })}
          {!isFull() ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setOpen(false);
                router.push('/garage/ajouter');
              }}
              style={({ pressed }) => [styles.carRow, row, pressed && { backgroundColor: C.surface }]}
            >
              <View style={styles.carAdd}>
                <Feather name="plus" size={IconSize.medium} color={C.onAccent} />
              </View>
              <Text style={[styles.forCarName, styles.forCarText, start, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('look.bento.add')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

/** The page while the shop answers: the light on, the car it is for, and the shape of what comes. */
function ProductSkeleton({ y }: { y: SharedValue<number> }) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.root}>
      <ProductStage product={null} y={y}>
        <ShoppingFor />
      </ProductStage>
      <View style={[styles.sheet, styles.fill]} accessible accessibilityRole="progressbar" accessibilityLabel={t('state.loading')}>
        <View style={[styles.column, styles.skeleton]}>
          <Skeleton style={{ height: 14, width: 72, borderRadius: 7 }} />
          <Skeleton style={{ height: 26, width: '88%', borderRadius: 8 }} />
          <Skeleton style={{ height: 26, width: '46%', borderRadius: 8 }} />
          <Skeleton style={{ height: 36, width: 168, borderRadius: 10, marginTop: Spacing.two }} />
          <Skeleton style={{ height: 96, borderRadius: Radius.card, marginTop: Spacing.two }} />
        </View>
      </View>
    </View>
  );
}

/** The purchase bar's height above the safe area, for the scroll padding under it. */
const BAR_HEIGHT = 76;

const useStyles = themed(({ C, dark, shadow, Elevation }) => ({
  root: { flex: 1, backgroundColor: C.background },
  // The page, over the part: the corner of a sheet of paper, as on Accueil and on a family's page.
  sheet: { marginTop: -OVERLAP, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, backgroundColor: C.background, ...(dark ? {} : shadow(-6, 18, 0.05)) },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  flex: { flex: 1 },
  identity: {
    paddingTop: 20,
    gap: Spacing.one,
  },
  name: { fontSize: 21, lineHeight: 27, color: C.text },
  pill: {
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.three,
    minHeight: Tap.min,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: Border.thin,
  },
  pressedDim: { opacity: 0.75 },
  note: { paddingTop: Spacing.two },
  // Wraps as a row, never inside the price: "89,000 DT" stays on one line and
  // the saving moves under it when the three do not fit.
  priceRow: { alignItems: 'baseline', flexWrap: 'wrap', columnGap: Spacing.two, rowGap: 2, paddingTop: 10 },
  price: { fontSize: 30, lineHeight: 37, letterSpacing: -0.5, color: C.text, flexShrink: 0 },
  struck: { textDecorationLine: 'line-through' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  // Reassurance, not a second call to action: no box, muted, below the button.
  facts: {
    marginTop: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.tile,
  },
  factsPressed: { backgroundColor: C.surface },
  fact: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: Spacing.one },
  factText: { textAlign: 'center' },
  factRule: { width: Border.thin, backgroundColor: C.border },
  refRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tag: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.chip,
    backgroundColor: C.surface,
  },
  block: {
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  priceBlock: {
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
  stock: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  // On one card, as every list of rows is; the first section's own line goes under its edge.
  sectionsIn: { marginTop: -1 },
  sections: { marginTop: Spacing.three, paddingHorizontal: Spacing.three, borderRadius: Radius.card, backgroundColor: C.card, overflow: 'hidden', ...Elevation.clipped },
  sectionsWaiting: { gap: Spacing.four, paddingVertical: Spacing.three },
  kv: {
    gap: Spacing.three,
    paddingVertical: Spacing.one,
  },
  kvLabel: {
    width: '38%',
  },
  kvValue: {
    flex: 1,
  },
  mono: {
    letterSpacing: 0.4,
  },
  refGroup: {
    gap: Spacing.one,
    paddingBottom: Spacing.two,
  },
  packRow: {
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Tap.min,
    borderRadius: Radius.tile,
  },
  pressed: { backgroundColor: C.surface },
  compat: { gap: Spacing.two },
  vehicleRow: {
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.tile,
  },
  vehicleMine: {
    backgroundColor: C.successSurface,
  },
  line: {
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingVertical: 2,
  },
  buyRow: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.three,
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...(dark ? {} : shadow(-4, 18, 0.05)),
  },
  barInner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', alignItems: 'center', gap: Spacing.two, minHeight: Tap.primary },
  // The drawn tab bar's frost (components/tab-bar), so the two read as one material.
  island: {
    alignItems: 'center',
    height: Tap.min,
    paddingHorizontal: 2,
    marginHorizontal: Spacing.two,
    borderRadius: Tap.min / 2,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web'
      ? ({
          borderColor: C.glassRim,
          backgroundColor: C.glass,
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          boxShadow: `${dark ? '0 6px 22px rgba(0,0,0,0.45)' : '0 4px 16px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)'}, inset 0 1px 0 ${C.glassShine}`,
        } as object)
      : {
          borderColor: C.glassEdge,
          backgroundColor: C.glassSolid,
          ...shadow(4, 12, 0.12),
        }),
  },
  islandBtn: { width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center', borderRadius: Tap.min / 2 },
  islandCart: { alignItems: 'center', gap: Spacing.two, height: Tap.min, minWidth: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: Tap.min / 2 },
  // The lens under the finger: white glass, as the tab bar's lens in flight.
  islandLens: {
    borderRadius: Tap.min / 2,
    ...(Platform.OS === 'web'
      ? ({
          backgroundColor: dark ? 'rgba(120,120,128,0.42)' : 'rgba(255,255,255,0.78)',
          backdropFilter: 'blur(3px) saturate(170%) brightness(1.05)',
          WebkitBackdropFilter: 'blur(3px) saturate(170%) brightness(1.05)',
          boxShadow: dark ? '0 4px 12px rgba(0,0,0,0.4)' : '0 4px 12px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)',
        } as object)
      : { backgroundColor: C.raised }),
  },
  islandAdded: { alignItems: 'center', gap: 4 },
  islandAddedText: { fontSize: 13, lineHeight: 16, color: C.text },
  // The shop's red with white figures, as both tab bars draw their badge.
  islandBadge: {
    position: 'absolute',
    top: -9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: Brand.red600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  islandBadgeText: { fontSize: 10, lineHeight: 13, color: Brand.white },
  fitList: { paddingTop: Spacing.one, paddingBottom: Spacing.two },
  noShrink: { flexShrink: 0 },
  shrink: { flexShrink: 1 },
  saveText: { fontSize: 13, lineHeight: 18, color: C.success },
  together: { gap: Spacing.two, paddingTop: Spacing.four },
  togetherTitle: { fontSize: 18, lineHeight: 24, color: C.text },
  togetherRow: { gap: Spacing.two, paddingBottom: Spacing.two },
  togetherTile: { width: 172 },
  viewCart: { paddingHorizontal: Spacing.three },
  // Every line a full 44 high for the thumb; the block's own padding is
  // small so it still reads as one compact line.
  fitBlock: { marginTop: 12, borderRadius: Radius.tile, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  fitHead: { alignItems: 'center', gap: Spacing.two, minHeight: Tap.min },
  // "Compatible avec votre BMW Série 1" on one line of a 390 pt phone.
  fitTitle: { fontSize: 14.5, lineHeight: 20 },
  fitWhy: { paddingBottom: Spacing.two },
  qty: { marginBottom: KEY_DEPTH },
  fitButton: { marginBottom: Spacing.two },
  // As many to a line as fit. Each is a finger tall; what is seen of it is less.
  fitActions: { flexWrap: 'wrap', columnGap: Spacing.two, rowGap: 0 },
  fitAction: { minHeight: Tap.min, justifyContent: 'center' },
  fitPill: { alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17 },
  fitPillText: { fontSize: 13, lineHeight: 18, color: C.text },
  instead: { alignItems: 'center', gap: 12, marginVertical: Spacing.one, padding: 10, borderRadius: 14, backgroundColor: C.raised },
  photo: plate(C),
  insteadArt: { width: 56, height: 56, borderRadius: 12, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  insteadFit: { alignItems: 'center', gap: 5 },
  insteadName: { fontSize: 14, lineHeight: 19, color: C.text },
  sheetBody: {
    gap: Spacing.three,
    paddingBottom: Spacing.two,
  },
  forCar: { alignItems: 'center', gap: Spacing.three, minHeight: 52, paddingHorizontal: Spacing.three, borderRadius: Radius.tile, backgroundColor: C.stageCard },
  forCarText: { flex: 1, minWidth: 0 },
  forCarName: { fontSize: 15, lineHeight: 20, color: C.text },
  carList: { maxHeight: 420 },
  carRow: { alignItems: 'center', gap: Spacing.three, minHeight: 60, paddingHorizontal: Spacing.two, borderRadius: Radius.tile },
  carRowOn: { backgroundColor: C.surface },
  carAdd: { width: 36, height: 36, borderRadius: 18, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
  forCarAction: { fontSize: 14, lineHeight: 20, color: C.text, textDecorationLine: 'underline' },
  fill: { flexGrow: 1 },
  skeleton: { gap: Spacing.three, paddingTop: Spacing.four },
}));

export { RouteError as ErrorBoundary } from '@/components/ui/route-error';
