import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, useWindowDimensions, View, type HostInstance } from 'react-native';
import Animated, { interpolate, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Product } from '@/api/catalogue';
import { PartImage } from '@/components/ui/part-image';
import { PressScale } from '@/components/ui/press-scale';
import { Price } from '@/components/ui/price';
import { Text } from '@/components/ui/text';
import { familyFor, plate, Radius, Spacing, studio, ZIndex, type ThemeColor } from '@/constants/theme';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { shortCarName } from '@/lib/car-name';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { feel } from '@/lib/haptics';
import { Ease, Spring, timed } from '@/lib/motion';
import { askedAbout, sharePart } from '@/lib/share-part';
import type { Rect } from '@/lib/where';
import { useGarage } from '@/store/garage';
import { usePeek } from '@/store/peek';

const MOST = 330;
const ART = 190;
const STOCK: Record<Product['availability'], { tone: ThemeColor; key: DictKey }> = {
  IN_STOCK: { tone: 'success', key: 'stock.inStock' },
  ON_ORDER: { tone: 'cautionText', key: 'stock.onOrder' },
  UNAVAILABLE: { tone: 'textFaint', key: 'stock.unavailable' },
};

/**
 * A part held under the finger: it comes up off the page, the page goes out
 * of focus behind it, and what can be done with it without opening it is
 * under it — in the basket, a question to the shop, sent to somebody.
 *
 * It is the tile itself that comes up, from where it was, and goes back
 * there; its place on the page is empty meanwhile (store/peek). A press on it
 * opens its page, as a press on the tile would have. Everything here can be
 * done without it: it is the short way, for whoever finds it, and a screen
 * reader is offered it by name.
 */
export function Peek() {
  const held = usePeek((s) => s.held);
  const [shown, setShown] = useState(held);
  if (held && held !== shown) setShown(held);
  return shown ? <Lifted key={shown.key + shown.part.id} part={shown.part} from={shown.from} leaving={!held} onGone={() => setShown(null)} /> : null;
}

function Lifted({ part, from, leaving, onGone }: { part: Product; from: Rect; leaving: boolean; onGone: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const addToCart = useAddToCart();
  const car = useGarage((s) => shortCarName(s.active, s.vehicles));
  const letGo = usePeek((s) => s.let);
  const picture = useRef<HostInstance>(null);
  const width = Math.min(MOST, screen.width - Spacing.four * 2);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };

  // Where it ends up is known once it is laid out; until then it is not drawn.
  const up = useSharedValue(0);
  const ready = useSharedValue(0);
  const end = useSharedValue({ x: 0, y: 0, width, height: 1 });
  const menu = useSharedValue(0);
  const rise = () => {
    if (ready.get()) return;
    ready.set(1);
    up.set(withSpring(1, { ...Spring.smooth, dampingRatio: 0.78 }));
    menu.set(withDelay(110, withSpring(1, { ...Spring.snappy, dampingRatio: 0.8 })));
  };
  useEffect(() => {
    if (!leaving) return;
    menu.set(withTiming(0, timed(120, Ease.leave)));
    up.set(
      withSpring(0, Spring.leave, () => {
        runOnJS(onGone)();
      }),
    );
    // Once, as it goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      letGo();
      return true;
    });
    return () => back.remove();
  }, [letGo]);

  const card = useAnimatedStyle(() => {
    const p = up.get();
    const at = end.get();
    const scale = interpolate(p, [0, 1], [from.width / at.width, 1]);
    // Its own top on the tile's, and its middle on the tile's.
    const x = interpolate(p, [0, 1], [from.x + from.width / 2 - (at.x + at.width / 2), 0]);
    const y = interpolate(p, [0, 1], [from.y - at.y - (at.height * (1 - scale)) / 2, 0]);
    return { opacity: ready.get() ? Math.min(1, 0.7 + p * 2) : 0, transform: [{ translateX: x }, { translateY: y }, { scale }] };
  });
  const list = useAnimatedStyle(() => ({ opacity: Math.min(1, menu.get() * 1.3), transform: [{ translateY: (1 - menu.get()) * -18 }, { scale: 0.92 + menu.get() * 0.08 }] }));

  const state = fitState(part);
  const fit = state ? FIT_LOOK[state] : null;
  const words = !state || !fit ? null : state === 'FITS' && car ? t('product.fitsYour', { car }) : state === 'DOES_NOT_FIT' && car ? t('product.notYour', { car }) : t(fit.label);
  const stock = STOCK[part.availability];
  const buyable = part.availability !== 'UNAVAILABLE' && part.fitment !== 'DOES_NOT_FIT';
  const open = () => {
    letGo();
    router.push({ pathname: '/produit/[slug]', params: { slug: part.slug } });
  };
  const add = () => {
    if (addToCart(part, 1, { from: picture })) feel.done();
    letGo();
  };
  const ask = () => {
    letGo();
    router.push({ pathname: '/demande', params: askedAbout(part) });
  };
  const share = () => {
    letGo();
    sharePart(part);
  };

  return (
    <View style={styles.layer} accessibilityViewIsModal testID="peek">
      <Behind up={up} />
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={letGo} style={StyleSheet.absoluteFill} />
      <View pointerEvents="box-none" style={[styles.middle, { paddingTop: insets.top + Spacing.three, paddingBottom: insets.bottom + Spacing.three }]}>
        <Animated.View
          style={[styles.lift, { width }, card]}
          onLayout={(e) => {
            const { x, y, width: w, height: h } = e.nativeEvent.layout;
            end.set({ x, y, width: w, height: h });
            rise();
          }}
        >
          <PressScale accessibilityRole="button" accessibilityLabel={[part.brand, part.name, words, t(stock.key)].filter(Boolean).join(', ')} onPress={open} style={styles.card} scaleTo={0.985}>
            <View ref={picture} collapsable={false} style={[styles.art, part.imageUrl ? styles.photo : null]}>
              <PartImage slug={part.familySlug} imageUrl={part.imageUrl} size={162} label={part.name} tagIllustration plate />
            </View>
            <View style={styles.words}>
              {part.brand ? <Text style={[styles.brand, align, { fontFamily: familyFor('display', rtl) }]}>{part.brand.toUpperCase()}</Text> : null}
              <Text style={[styles.name, align, { fontFamily: familyFor('heading', rtl) }]}>{part.name}</Text>
              {fit && words ? (
                <View style={[row, styles.line]}>
                  <Feather name={fit.icon} size={15} color={C[fit.iconTone]} />
                  <Text variant="hint" tone={C[fit.tone]} style={[styles.shrink, align]}>
                    {words}
                  </Text>
                </View>
              ) : null}
              <View style={[row, styles.foot]}>
                <Price value={part.price} compareAt={part.compareAtPrice} />
                <View style={[row, styles.line]}>
                  <View style={[styles.dot, { backgroundColor: C[stock.tone] }]} />
                  <Text variant="hint" tone={C[stock.tone]}>
                    {t(stock.key)}
                  </Text>
                </View>
              </View>
            </View>
          </PressScale>
        </Animated.View>
        <Animated.View style={[styles.menu, { width: Math.min(width, 268), alignSelf: 'center' }, list]}>
          {buyable ? <Action first icon="shopping-cart" label={t('product.add')} onPress={add} /> : null}
          <Action first={!buyable} icon="message-circle" label={t('expert.askShop')} onPress={ask} />
          <Action icon="share" label={t('product.share')} onPress={share} />
        </Animated.View>
      </View>
    </View>
  );
}

/** One of the things to do with it, its sign at the far end of the row as in the phone's own menus. */
function Action({ icon, label, onPress, first = false }: { icon: React.ComponentProps<typeof Feather>['name']; label: string; onPress: () => void; first?: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, { flexDirection: rtl ? 'row-reverse' : 'row' }, !first && styles.rule, pressed && styles.pressed]}>
      <Text grow={1.4} style={[styles.actionText, { textAlign: rtl ? 'right' : 'left', fontFamily: familyFor('bodyMedium', rtl) }]}>
        {label}
      </Text>
      <Feather name={icon} size={19} color={C.text} />
    </Pressable>
  );
}

const Blur = Animated.createAnimatedComponent(BlurView);

/** The page, out of focus: the system's own blur on the iPhone, the browser's, and a shade on Android. */
function Behind({ up }: { up: SharedValue<number> }) {
  const { dark } = useTheme();
  const styles = useStyles();
  const strength = useAnimatedProps(() => ({ intensity: Math.max(0, up.get()) * 34 }));
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, up.get())) }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Platform.OS === 'ios' ? <Blur tint={dark ? 'dark' : 'light'} animatedProps={strength} style={StyleSheet.absoluteFill} /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
    </View>
  );
}

const useStyles = themed(({ C, dark, Elevation }) => ({
  layer: { ...StyleSheet.absoluteFill, zIndex: ZIndex.sheet },
  shade: {
    backgroundColor: dark ? 'rgba(0,0,0,0.62)' : Platform.OS === 'ios' ? 'rgba(20,20,24,0.22)' : 'rgba(20,20,24,0.42)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as object) : {}),
  },
  middle: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  lift: { borderRadius: Radius.sheet, ...Elevation.lifted },
  card: { borderRadius: Radius.sheet, padding: 10, gap: 12, backgroundColor: C.card },
  art: { height: ART, borderRadius: 20, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: plate(C),
  words: { paddingHorizontal: 8, paddingBottom: 8, gap: 5 },
  brand: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4, color: C.maker },
  name: { fontSize: 18, lineHeight: 24, color: C.text },
  line: { alignItems: 'center', gap: 6 },
  foot: { alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: Spacing.two, paddingTop: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  shrink: { flexShrink: 1 },
  menu: { borderRadius: 20, backgroundColor: C.card, overflow: 'hidden', ...Elevation.clipped },
  action: { alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 18 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  actionText: { flex: 1, fontSize: 16, lineHeight: 21, color: C.text },
  pressed: { backgroundColor: C.surface },
}));
