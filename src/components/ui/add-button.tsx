import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Pressable, StyleSheet, View, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { Product } from '@/api/catalogue';
import { familyFor, Tap } from '@/constants/theme';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { KEY_DOWN, Spring, timed } from '@/lib/motion';
import { useBasketBar } from '@/store/basket-bar';
import { MAX_QTY, useCart } from '@/store/cart';
import { Figure } from './figure';

const ROUND = Tap.min;
/** − n +, open. A tile too narrow for it gives it what it has. */
const WIDE = 128;
/** What is seen of the key's side: a small key, a short way down. */
export const DEPTH = 3;
/** Left alone this long, it closes on its number. */
const STAYS = 2600;

/**
 * "+" on a part in a list, and what it becomes.
 *
 * It is a key like the shop's other buttons (ui/key). One press puts one in
 * the basket, where the key stays down, and opens it into − 1 +, with the plus
 * still under the thumb: two more presses in the same place make three, and
 * the bin beside them takes it back. Left alone it closes on its number, so
 * a list says what is already in the basket — it used to look the same
 * before and after, and the way to take a part back out was two screens away.
 *
 * Never on a part that cannot be had, nor on one known not to fit: the
 * caller decides (ui/product-tile, ui/result-row).
 *
 * `picture`: the part's own on the screen, which is what flies to the basket.
 * It fills the width it is given and stands at its far end.
 */
export function AddButton({ product, picture, style }: { product: Product; picture?: RefObject<HostInstance | null>; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const qty = useCart((s) => s.items.find((i) => i.productId === product.id)?.qty ?? 0);
  const setQty = useCart((s) => s.setQty);
  const addToCart = useAddToCart();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const stay = () => {
    clearTimeout(timer.current);
    setOpen(true);
    timer.current = setTimeout(() => setOpen(false), STAYS);
  };
  const wide = open && qty > 0;

  const more = () => {
    if (!addToCart(product, 1, { from: qty ? undefined : picture })) return;
    if (qty) feel.tick();
    else feel.done();
    stay();
  };
  const fewer = () => {
    feel.tick();
    setQty(product.id, qty - 1);
    // The bar counts down with it while it is there, and is not called up for that.
    if (useBasketBar.getState().now) useBasketBar.getState().show({ productId: product.id, slug: product.familySlug, imageUrl: product.imageUrl });
    stay();
  };

  // One number for the key, one for the pill it opens into; every piece below is moved by those two and none is ever measured again.
  const inBasket = useSharedValue(qty ? 1 : 0);
  const opened = useSharedValue(0);
  const room = useSharedValue<number>(WIDE);
  const down = useSharedValue(0);
  useEffect(() => {
    opened.set(withSpring(wide ? 1 : 0, Spring.snappy));
  }, [wide, opened]);
  const had = useRef(qty > 0);
  useEffect(() => {
    if (had.current === qty > 0) return;
    had.current = qty > 0;
    inBasket.set(withSpring(qty ? 1 : 0, Spring.key));
  }, [qty, inBasket]);
  // Out of the basket it is a key; in it, the key is down and stays there.
  const sunk = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(down.get(), inBasket.get()) * DEPTH }] }));
  const side = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, inBasket.get())) }));
  // The pill is as wide as it can be from the start and slides in behind its window; its own round end leads.
  const toward = rtl ? 1 : -1;
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: toward * opened.get() * (room.get() - ROUND) }] }));
  const gold = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, inBasket.get() * 1.6)) }));
  const ends = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, opened.get() * 1.5 - 0.5)) }));
  const plus = useAnimatedStyle(() => ({ opacity: Math.max(Math.min(1, Math.max(0, opened.get() * 1.5 - 0.5)), 1 - Math.min(1, Math.max(0, inBasket.get()) * 1.6)) }));
  const count = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, inBasket.get() * 1.4 - 0.2)),
    transform: [{ translateX: (toward * opened.get() * (room.get() - ROUND)) / 2 }, { scale: 0.5 + inBasket.get() * 0.5 }],
  }));
  const full = qty >= MAX_QTY;
  const near = rtl ? { right: 0 } : { left: 0 };
  const far = rtl ? { left: 0 } : { right: 0 };
  const press = { onPressIn: () => down.set(withTiming(1, timed(KEY_DOWN))), onPressOut: () => down.set(withSpring(0, Spring.key)) };

  return (
    <View pointerEvents="box-none" style={[styles.line, { alignItems: rtl ? 'flex-start' : 'flex-end' }, style]}>
      <View pointerEvents="box-none" style={styles.key} onLayout={(e) => room.set(e.nativeEvent.layout.width)} testID={qty ? 'in-basket' : undefined}>
        <Animated.View pointerEvents="none" style={[styles.side, far, side]} />
        <Animated.View pointerEvents="box-none" style={[styles.face, sunk]}>
          <Animated.View pointerEvents="none" style={[styles.pill, rtl ? { right: '100%', marginRight: -ROUND } : { left: '100%', marginLeft: -ROUND }, pill]}>
            <Animated.View style={[StyleSheet.absoluteFill, styles.gold, gold]} />
          </Animated.View>
          {/* The screen reader hears the number from the button that holds it. */}
          <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.end, far, styles.middle, count]}>
            {qty ? <Figure text={String(qty)} align="center" style={[styles.number, { fontFamily: familyFor('headingStrong', false) }]} /> : null}
          </Animated.View>
          {qty ? (
            <Animated.View style={[styles.end, near, ends]} pointerEvents={wide ? 'auto' : 'none'}>
              <Pressable accessibilityRole="button" accessibilityLabel={qty > 1 ? t('product.less') : t('common.remove')} accessibilityElementsHidden={!wide} importantForAccessibility={wide ? 'auto' : 'no-hide-descendants'} onPress={fewer} style={({ pressed }) => [styles.press, pressed && styles.pressed]}>
                <Feather name={qty > 1 ? 'minus' : 'trash-2'} size={qty > 1 ? 18 : 16} color={C.onInk} />
              </Pressable>
            </Animated.View>
          ) : null}
          <Animated.View style={[styles.end, far, plus]} pointerEvents={qty && !wide ? 'none' : 'auto'}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={qty ? t('product.more') : t('product.quickAdd', { name: product.name })}
              accessibilityState={{ disabled: full }}
              accessibilityElementsHidden={qty > 0 && !wide}
              importantForAccessibility={qty > 0 && !wide ? 'no-hide-descendants' : 'auto'}
              disabled={full}
              onPress={more}
              {...(qty ? null : press)}
              hitSlop={qty ? undefined : 4}
              style={({ pressed }) => [styles.press, pressed && qty > 0 && styles.pressed]}
            >
              <Feather name="plus" size={20} color={qty ? (full ? C.textFaint : C.onInk) : C.onAccent} />
            </Pressable>
          </Animated.View>
          {qty && !wide ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${product.name}, ${t('product.inBasket', { n: qty })}`} onPress={() => { feel.tick(); stay(); }} hitSlop={4} style={({ pressed }) => [styles.end, far, styles.middle, styles.round, pressed && styles.pressed]} />
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  line: { position: 'absolute' },
  key: { width: WIDE, maxWidth: '100%', height: ROUND + DEPTH },
  side: { position: 'absolute', top: DEPTH, width: ROUND, height: ROUND, borderRadius: ROUND / 2, backgroundColor: C.accentEdge },
  // The window the pill slides in; its far end is the key's.
  face: { height: ROUND, borderRadius: ROUND / 2, overflow: 'hidden' },
  pill: { position: 'absolute', top: 0, width: '100%', height: ROUND, borderRadius: ROUND / 2, backgroundColor: C.ink },
  gold: { borderRadius: ROUND / 2, backgroundColor: C.accent },
  round: { borderRadius: ROUND / 2 },
  middle: { alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 16, lineHeight: 21, color: C.onInk, minWidth: 20, textAlign: 'center' },
  end: { position: 'absolute', top: 0, width: ROUND, height: ROUND },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: ROUND / 2 },
  pressed: { backgroundColor: 'rgba(127,127,132,0.38)' },
}));
