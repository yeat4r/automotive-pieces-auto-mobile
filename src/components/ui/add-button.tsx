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
import { Spring, timed } from '@/lib/motion';
import { useBasketBar } from '@/store/basket-bar';
import { MAX_QTY, useCart } from '@/store/cart';
import { Figure } from './figure';

const ROUND = Tap.min;
/** − n +, open. A tile too narrow for it gives it what it has. */
const WIDE = 128;
/** Left alone this long, it closes on its number. */
const STAYS = 2600;

/**
 * "+" on a part in a list, and what it becomes.
 *
 * One press puts one in the basket and opens it into − 1 +, with the plus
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

  const width = useSharedValue<number>(ROUND);
  const inside = useSharedValue(0);
  const counted = useSharedValue(qty ? 1 : 0);
  useEffect(() => {
    width.set(withSpring(wide ? WIDE : ROUND, Spring.snappy));
    inside.set(withTiming(wide ? 1 : 0, timed(wide ? 220 : 120)));
  }, [wide, width, inside]);
  useEffect(() => {
    counted.set(withSpring(qty ? 1 : 0, Spring.bouncy));
  }, [qty, counted]);
  const pill = useAnimatedStyle(() => ({ width: width.get() }));
  const ends = useAnimatedStyle(() => ({ opacity: inside.get() }));
  const gold = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, counted.get())) }));
  const plus = useAnimatedStyle(() => ({ opacity: Math.max(inside.get(), 1 - Math.min(1, counted.get() * 1.6)) }));
  const count = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, counted.get() * 1.4 - 0.2)), transform: [{ scale: 0.5 + counted.get() * 0.5 }] }));
  const full = qty >= MAX_QTY;
  const near = rtl ? { right: 0 } : { left: 0 };
  const far = rtl ? { left: 0 } : { right: 0 };

  return (
    <View pointerEvents="box-none" style={[styles.line, { alignItems: rtl ? 'flex-start' : 'flex-end' }, style]}>
      <Animated.View style={[styles.pill, pill]} testID={qty ? 'in-basket' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.gold, gold]} />
        {/* The screen reader hears the number from the button that holds it. */}
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.middle, count]}>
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
            hitSlop={qty ? undefined : 4}
            style={({ pressed }) => [styles.press, pressed && (qty ? styles.pressed : styles.goldPressed)]}
          >
            <Feather name="plus" size={20} color={qty ? (full ? C.textFaint : C.onInk) : C.onAccent} />
          </Pressable>
        </Animated.View>
        {qty && !wide ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${product.name}, ${t('product.inBasket', { n: qty })}`} onPress={() => { feel.tick(); stay(); }} hitSlop={4} style={({ pressed }) => [StyleSheet.absoluteFill, styles.press, pressed && styles.pressed]} />
        ) : null}
      </Animated.View>
    </View>
  );
}

const useStyles = themed(({ C, shadow }) => ({
  line: { position: 'absolute' },
  pill: { height: ROUND, maxWidth: '100%', borderRadius: ROUND / 2, backgroundColor: C.ink, overflow: 'hidden', ...shadow(2, 6, 0.14) },
  gold: { backgroundColor: C.accent },
  middle: { alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 16, lineHeight: 21, color: C.onInk, minWidth: 20, textAlign: 'center' },
  end: { position: 'absolute', top: 0, width: ROUND, height: ROUND },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: ROUND / 2 },
  pressed: { backgroundColor: 'rgba(127,127,132,0.38)' },
  goldPressed: { backgroundColor: C.accentPressed },
}));
