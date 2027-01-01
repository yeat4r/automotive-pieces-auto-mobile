import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { FLY_MS, useFlight } from '@/components/add-flight';
import { Burst } from '@/components/ui/confetti';
import { Figure } from '@/components/ui/figure';
import { FillBar } from '@/components/ui/fill-bar';
import { Glass } from '@/components/ui/glass';
import { PartImage } from '@/components/ui/part-image';
import { Text } from '@/components/ui/text';
import { familyFor, plate, Spacing, studio, Tap, ZIndex } from '@/constants/theme';
import { quoteOf, useCartQuote } from '@/hooks/use-cart-quote';
import { useFootRoom } from '@/hooks/use-foot-room';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { formatDT } from '@/lib/format';
import { feel } from '@/lib/haptics';
import { Ease, landing, Spring, timed } from '@/lib/motion';
import { useBasketBar, type Added } from '@/store/basket-bar';
import { useCart, type CartItem } from '@/store/cart';
import { useToast } from '@/store/toast';

/** As wide as the tab bar it stands on, and no wider than a phone. */
const SIDE = 21;
const MOST = 480;
/** The pile, the total and the arrow; and under them the bar to free delivery, in a shop that has it. */
const ROW = 74;
const WAY = 13;
const PAD = 12;
const THUMB = 46;
const STEP = 15;
const PILE = 3;
const STAYS = 4600;

/** Whether the shop gives delivery from some amount on, as it last said: the card has the room for its bar from the first frame, before the basket is priced. */
let gives = true;

/**
 * The basket, for a few seconds, each time something goes in.
 *
 * The part itself comes down onto the pile (components/add-flight), the
 * number on it turns, and beside it is what the basket comes to and what is
 * left before delivery is free — the shop's own figures, asked for as the
 * part lands, never added up here. That last is also a bar along the card's
 * foot, which goes on from where it was: what is seen is what this part has
 * added. The moment it is full there is a handful of paper; a basket that had
 * free delivery already has nothing more to celebrate. The whole card is the
 * way to the basket. Left alone it goes down into the basket's tab, which is
 * where it can be found again.
 *
 * It used to be a black strip, "Ajouté au panier", over the two parts the
 * customer was comparing: it said that something had happened, and nothing
 * they did not know.
 *
 * Pushed down it goes at once. Once, at the root, over every page.
 */
export function BasketBar() {
  const now = useBasketBar((s) => s.now);
  // What is drawn: it stays while the bar leaves.
  const [bar, setBar] = useState<Added | null>(null);
  if (now && now !== bar) setBar(now);
  return bar ? <Bar added={bar} leaving={!now} onGone={() => setBar(null)} /> : null;
}

function Bar({ added, leaving, onGone }: { added: Added; leaving: boolean; onGone: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const screen = useWindowDimensions();
  const reduced = useReducedMotion();
  const { room, inTabs } = useFootRoom();
  const hide = useBasketBar((s) => s.hide);
  const land = useBasketBar((s) => s.land);
  const recent = useBasketBar((s) => s.recent);
  const message = useToast((s) => s.toast);
  const launch = useFlight((s) => s.launch);
  const items = useCart((s) => s.items);
  const { state } = useCartQuote();
  const quote = quoteOf(state);
  const count = items.reduce((n, i) => n + i.qty, 0);
  const offered = quote ? quote.freeShippingThreshold > 0 : gives;
  const tall = offered ? ROW + WAY : ROW;
  useEffect(() => {
    if (quote) gives = quote.freeShippingThreshold > 0;
  }, [quote]);

  const width = Math.min(MOST, screen.width - SIDE * 2);
  const bottom = room + Spacing.two;
  // The newest on top, at the end of the pile.
  const pile = [...recent.map((id) => items.find((i) => i.productId === id)), ...[...items].reverse().filter((i) => !recent.includes(i.productId))].filter((i): i is CartItem => Boolean(i)).slice(0, PILE).reverse();

  // In, and out. Out is down into the basket's tab where there is one.
  const up = useSharedValue(0);
  const sink = useSharedValue(0);
  const drag = useSharedValue(0);
  const slot = (Math.min(560, screen.width - SIDE * 2) / 5) * (rtl ? -1 : 1);
  const down = tall / 2 + Spacing.two + 30;
  useEffect(() => {
    if (!leaving) {
      sink.set(withTiming(0, timed(160)));
      up.set(withSpring(1, { ...Spring.smooth, dampingRatio: 0.82 }));
      return;
    }
    const gone = () => {
      if (inTabs) land();
      onGone();
    };
    sink.set(
      withTiming(1, timed(reduced ? 0 : 340, Ease.inOut), () => {
        runOnJS(gone)();
      }),
    );
    // Once each way: what it needs to know of the page is read as it goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const moving = useAnimatedStyle(() => {
    const s = sink.get();
    return {
      opacity: Math.min(1, up.get() * 1.8) * (1 - s * s),
      transform: [{ translateX: inTabs ? s * slot : 0 }, { translateY: (1 - up.get()) * (tall + 30) + drag.get() + s * down }, { scale: (0.94 + 0.06 * up.get()) * (1 - s * (inTabs ? 0.82 : 0.1)) }],
    };
  });

  // It stays a while after the last part, and not at all once the basket is empty or something else is being said.
  useEffect(() => {
    if (leaving) return;
    const timer = setTimeout(hide, STAYS);
    return () => clearTimeout(timer);
  }, [added.id, count, leaving, hide]);
  useEffect(() => {
    if (!count || message) hide();
  }, [count, message, hide]);

  // The part's picture, from where it was to its place on the pile.
  useEffect(() => {
    if (!added.from || reduced) return;
    const at = PAD + Math.min(PILE, pile.length) * STEP - STEP + THUMB / 2;
    const left = (screen.width - width) / 2;
    launch({ from: added.from, to: { x: rtl ? left + width - at : left + at, y: screen.height - bottom - tall + ROW / 2 }, small: THUMB, slug: added.slug ?? '', imageUrl: added.imageUrl, confirm: false });
    // The one that has just gone in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [added.id]);

  const pan = usePanGesture({
    activeOffsetY: 8,
    failOffsetX: [-16, 16],
    onUpdate: (e) => drag.set(Math.max(0, e.translationY)),
    onDeactivate: (e) => {
      if (landing(drag.get(), e.velocityY) > 34) runOnJS(hide)();
      else drag.set(withSpring(0, Spring.snappy));
    },
  });

  const earned = offered && quote !== null && quote.remainingForFree <= 0;
  const share = !quote || !offered ? 0 : earned ? 1 : Math.max(0.03, Math.min(0.96, (quote.subtotal - quote.discount) / quote.freeShippingThreshold));
  // Just reached, in front of the customer: the line gives a little, and there is paper.
  const [reached, setReached] = useState(false);
  if (reached && !earned) setReached(false);
  const cheer = useSharedValue(1);
  const full = () => {
    setReached(true);
    feel.done();
    cheer.set(withSequence(withSpring(1.08, Spring.press), withSpring(1, Spring.bouncy)));
  };
  const news = useAnimatedStyle(() => ({ transform: [{ scale: cheer.get() }] }));
  const total = quote ? formatDT(quote.subtotal - quote.discount) : null;
  const words = !quote ? t('cart.itemCount', { n: count }) : earned ? t('cart.freeEarned') : offered ? t('cart.toFreeShort', { amount: formatDT(quote.remainingForFree) }) : t('cart.itemCount', { n: count });
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const held = added.from && !reduced ? FLY_MS - 90 : 0;

  return (
    <View pointerEvents="box-none" style={[styles.layer, { bottom }]}>
      <GestureHandlerRootView style={{ width }}>
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.lift, moving]} testID="basket-bar">
            <Glass tone="bright" style={styles.bar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[t('product.viewCart'), t('cart.itemCount', { n: count }), total].filter(Boolean).join(', ')}
                onPress={() => {
                  hide();
                  router.navigate('/panier');
                }}
                style={({ pressed }) => [{ height: tall }, pressed && styles.pressed]}
              >
                <View style={[styles.row, row]}>
                  <View style={{ width: THUMB + (Math.max(1, pile.length) - 1) * STEP, height: THUMB }}>
                    {pile.map((item, i) => (
                      <Thumb key={item.productId} item={item} place={i} rtl={rtl} beat={item.productId === added.productId ? added.id : 0} held={held} />
                    ))}
                    <View style={[styles.count, rtl ? { left: -7 } : { right: -7 }]}>
                      <Figure text={String(count)} align="center" style={[styles.countText, { fontFamily: familyFor('display', false) }]} />
                    </View>
                  </View>
                  <View style={styles.words}>
                    {total ? (
                      <Figure text={total} align={rtl ? 'right' : 'left'} style={[styles.total, { fontFamily: familyFor('headingStrong', false) }]} />
                    ) : (
                      <Text numberOfLines={1} style={[styles.total, align, { fontFamily: familyFor('headingStrong', rtl) }]}>
                        {t('product.added')}
                      </Text>
                    )}
                    <Animated.View style={[{ transformOrigin: rtl ? 'right' : 'left' }, news]}>
                      <Text variant="hint" grow={1.2} numberOfLines={2} tone={earned ? C.success : C.textMuted} style={[styles.hint, align]}>
                        {words}
                      </Text>
                    </Animated.View>
                  </View>
                  <View style={styles.go}>
                    <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={20} color={C.onAccent} />
                  </View>
                </View>
                {offered ? <FillBar share={share} height={6} after={held + 120} onFull={full} style={styles.way} /> : null}
              </Pressable>
            </Glass>
            {/* Over the card's edge, which the glass would cut it at. */}
            <View style={[styles.end, rtl ? { left: PAD + 6 } : { right: PAD + 6 }]} pointerEvents="none">
              <Burst on={reached} />
            </View>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}

/** One part on the pile: it moves along as others come, and gives a little when it is the one that lands. */
function Thumb({ item, place, rtl, beat, held }: { item: CartItem; place: number; rtl: boolean; beat: number; held: number }) {
  const styles = useStyles();
  const x = useSharedValue(place * STEP);
  const pop = useSharedValue(beat && held ? 0 : 1);
  useEffect(() => {
    x.set(withSpring(place * STEP, Spring.snappy));
  }, [place, x]);
  const known = useRef(false);
  useEffect(() => {
    if (!beat) return;
    // The first time it is the picture that lands; after that it is already there, and only feels another.
    pop.set(known.current || !held ? withSequence(withSpring(1.14, Spring.press), withSpring(1, Spring.bouncy)) : withDelay(held, withSpring(1, Spring.bouncy)));
    known.current = true;
  }, [beat, held, pop]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 2), transform: [{ translateX: (rtl ? -1 : 1) * x.get() }, { scale: 0.6 + 0.4 * pop.get() }] }));
  return (
    <Animated.View style={[styles.thumb, item.imageUrl ? styles.photo : null, rtl ? { right: 0 } : { left: 0 }, { zIndex: place }, style]}>
      <PartImage slug={item.familySlug ?? ''} imageUrl={item.imageUrl} size={38} />
    </Animated.View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  layer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: ZIndex.toast },
  lift: { borderRadius: 26, ...Elevation.lifted },
  bar: { borderRadius: 26, overflow: 'hidden' },
  row: { height: ROW, alignItems: 'center', gap: 14, paddingHorizontal: PAD },
  pressed: { opacity: 0.72 },
  thumb: { position: 'absolute', top: 0, width: THUMB, height: THUMB, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 2, borderColor: C.raised, ...studio(C) },
  photo: plate(C),
  count: { position: 'absolute', top: -6, zIndex: 9, minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ink },
  countText: { fontSize: 12, lineHeight: 15, color: C.onInk },
  words: { flex: 1, minWidth: 0, gap: 1 },
  total: { fontSize: 17, lineHeight: 22, color: C.text },
  hint: { fontSize: 12.5, lineHeight: 16 },
  go: { width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent },
  // Under the row, as far from the card's sides as from its foot.
  way: { marginTop: -3, marginHorizontal: PAD + 2 },
  end: { position: 'absolute', bottom: 13, width: 0, height: 0 },
}));
