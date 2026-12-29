import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type AnimatedStyle } from 'react-native-reanimated';

import { productApi, type Compared } from '@/api/product';
import { Border, familyFor, MaxContentWidth, plate, Radius, Spacing, studio, Tap, type ThemeColor } from '@/constants/theme';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { cheapest, specsToCompare } from '@/lib/compare';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { formatDT } from '@/lib/format';
import { track } from '@/services/analytics';
import { useGarage } from '@/store/garage';
import { PartImage } from './part-image';
import { PressScale } from './press-scale';
import { Price } from './price';
import { Text } from './text';

const STOCK: Record<Compared['availability'], { tone: ThemeColor; key: DictKey }> = {
  IN_STOCK: { tone: 'success', key: 'stock.inStock' },
  ON_ORDER: { tone: 'cautionText', key: 'stock.onOrder' },
  UNAVAILABLE: { tone: 'textFaint', key: 'stock.unavailable' },
};

/** A column wide enough for a price and a verdict; the next one shows its edge. */
const COLUMN = 148;

/**
 * This part beside the others of its kind: the price, whether each fits the
 * car, whether it is there, and what the shop has written about at least two
 * of them (lib/compare).
 *
 * This part stays where it is while the others pass beside it, so that each
 * is always read against it. What they all say alike is set quietly; what
 * differs is what one looks for. Four at most: more is not a choice.
 */
export function Compare({ parts }: { parts: Compared[] }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const addToCart = useAddToCart();
  const engineId = useGarage((s) => s.active?.engineId);
  const { width } = useWindowDimensions();
  const room = Math.min(width, MaxContentWidth) - Spacing.three * 2;
  const column = Math.max(COLUMN, Math.floor(room / parts.length));
  // How much of the table is out of sight. In Arabic it starts at its other end, where this part is.
  const hidden = Math.max(0, column * parts.length - room);

  const list = useRef<Animated.ScrollView>(null);
  const gone = useSharedValue(rtl ? hidden : 0);
  const onScroll = useAnimatedScrollHandler((e) => {
    gone.set(e.contentOffset.x);
  });
  const pinned = useAnimatedStyle(() => ({ transform: [{ translateX: rtl ? gone.get() - hidden : gone.get() }] }));
  const edge = useAnimatedStyle(() => ({ opacity: interpolate(rtl ? hidden - gone.get() : gone.get(), [0, 16], [0, 1], Extrapolation.CLAMP) }));

  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const start = { alignItems: rtl ? ('flex-end' as const) : ('flex-start' as const) };
  const line = { column, room, row, pinned, edge, rtl };

  const least = cheapest(parts);
  const states = parts.map(fitState);
  const places = parts.map((p) => [p.axle ? t(`axle.${p.axle}`) : null, p.side ? t(`side.${p.side}`) : null].filter(Boolean).join(' · ') || null);
  const buyable = (p: Compared) => p.availability !== 'UNAVAILABLE' && p.fitment !== 'DOES_NOT_FIT';

  const open = (part: Compared) => {
    track('compare_used', { action: 'open', productId: part.id });
    router.push({ pathname: '/produit/[slug]', params: { slug: part.slug } });
  };

  const heads = parts.map((part, i) => {
    const words = (
      <>
        <View style={[styles.art, part.imageUrl ? styles.photo : null]}>
          <PartImage slug={part.familySlug} imageUrl={part.imageUrl} size={part.imageUrl ? 80 : 66} />
          {i === 0 ? (
            <View style={[styles.mine, rtl ? { right: 6 } : { left: 6 }]}>
              <Text style={[styles.mineText, { fontFamily: familyFor('bodyMedium', rtl) }]}>{t('compare.thisOne')}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.name, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{part.name}</Text>
      </>
    );
    if (i === 0) {
      return (
        <View key={part.id} style={styles.head}>
          {words}
        </View>
      );
    }
    const state = states[i];
    return (
      <Pressable
        key={part.id}
        accessibilityRole="button"
        accessibilityLabel={[part.name, formatDT(part.price), state ? t(FIT_LOOK[state].short) : null, t(STOCK[part.availability].key)].filter(Boolean).join(', ')}
        onPressIn={() => productApi.prefetch(part, engineId)}
        onPress={() => open(part)}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}
      >
        {words}
      </Pressable>
    );
  });
  const prices = parts.map((part, i) => (
    <View key={part.id} style={start}>
      <Price value={part.price} />
      {i === least ? (
        <Text variant="hint" tone={C.success}>
          {t('compare.cheapest')}
        </Text>
      ) : null}
    </View>
  ));
  const fits = states.map((state, i) => {
    const look = FIT_LOOK[state ?? 'UNKNOWN'];
    return (
      <View key={parts[i].id} style={[row, styles.fact]}>
        <Feather name={look.icon} size={13} color={C[look.iconTone]} />
        <Text variant="hint" tone={C[look.tone]}>
          {t(look.short)}
        </Text>
      </View>
    );
  });
  const stocks = parts.map(({ id, availability }) => (
    <View key={id} style={[row, styles.fact]}>
      <View style={[styles.dot, { backgroundColor: C[STOCK[availability].tone] }]} />
      <Text variant="hint" tone={C[STOCK[availability].tone]}>
        {t(STOCK[availability].key)}
      </Text>
    </View>
  ));
  /** What the shop has written, quietly where they all say the same. */
  const said = (values: (string | null)[], same: boolean) =>
    values.map((value, i) => (
      <Text key={parts[i].id} variant="body" tone={value === null || same ? C.textFaint : C.text} style={[align, styles.value]}>
        {value ?? '—'}
      </Text>
    ));
  const adds = parts.map((part, i) =>
    i > 0 && buyable(part) ? (
      <PressScale
        key={part.id}
        accessibilityRole="button"
        accessibilityLabel={t('compare.add', { name: part.name })}
        onPress={() => {
          track('compare_used', { action: 'add', productId: part.id });
          addToCart(part);
        }}
        style={[row, styles.add]}
        pressedStyle={{ backgroundColor: C.buttonPressed }}
        scaleTo={0.96}
      >
        <Feather name="plus" size={16} color={C.text} />
        <Text style={[styles.addText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('product.addShort')}</Text>
      </PressScale>
    ) : null,
  );

  return (
    <View style={styles.card} testID="compare">
      <Animated.ScrollView
        ref={list}
        horizontal
        bounces={hidden > 0}
        scrollEnabled={hidden > 0}
        // It comes to rest on a whole part, beside this one.
        snapToOffsets={parts.map((_, i) => (rtl ? Math.max(0, hidden - i * column) : Math.min(hidden, i * column)))}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onContentSizeChange={() => {
          if (rtl) list.current?.scrollToEnd({ animated: false });
        }}
      >
        <View>
          <Line {...line} first cells={heads} />
          <Line {...line} label={t('compare.price')} cells={prices} />
          {states[0] ? <Line {...line} label={t('compare.fit')} cells={fits} /> : null}
          <Line {...line} label={t('compare.stock')} cells={stocks} />
          {places.some(Boolean) ? <Line {...line} label={t('compare.position')} cells={said(places, places.every((p) => p !== null && p === places[0]))} /> : null}
          {specsToCompare(parts).map((spec) => (
            <Line key={spec.label} {...line} label={spec.label} cells={said(spec.values, spec.same)} />
          ))}
          {parts.slice(1).some(buyable) ? <Line {...line} cells={adds} /> : null}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

/** One thing about each part, side by side: what it is about on a line of its own, which stays as this part does. */
function Line({
  label,
  cells,
  column,
  room,
  row,
  pinned,
  edge,
  rtl,
  first = false,
}: {
  label?: string;
  cells: ReactNode[];
  column: number;
  /** What can be seen of the table at once. */
  room: number;
  row: StyleProp<ViewStyle>;
  pinned: AnimatedStyle<ViewStyle>;
  edge: AnimatedStyle<ViewStyle>;
  rtl: boolean;
  first?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={!first && styles.rule}>
      {label ? (
        <Animated.View style={[styles.label, { width: Math.min(room, column * cells.length), alignSelf: rtl ? 'flex-end' : 'flex-start' }, pinned]}>
          <Text variant="hint" style={{ textAlign: rtl ? 'right' : 'left' }}>
            {label}
          </Text>
        </Animated.View>
      ) : null}
      <View style={row}>
        {cells.map((cell, i) =>
          i === 0 ? (
            <Animated.View key={i} style={[styles.cell, label ? styles.under : null, styles.stays, { width: column }, pinned]}>
              {cell}
              <Animated.View pointerEvents="none" style={[styles.edge, rtl ? { left: 0 } : { right: 0 }, edge]} />
            </Animated.View>
          ) : (
            <View key={i} style={[styles.cell, label ? styles.under : null, { width: column }]}>
              {cell}
            </View>
          ),
        )}
      </View>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  card: { borderRadius: Radius.card, backgroundColor: C.card, overflow: 'hidden', ...Elevation.clipped },
  rule: { borderTopWidth: Border.hairline, borderTopColor: C.border },
  label: { paddingHorizontal: 12, paddingTop: 10 },
  cell: { paddingHorizontal: 12, paddingVertical: 12 },
  under: { paddingTop: 3, paddingBottom: 10 },
  // It lies over the ones that pass under it.
  stays: { zIndex: 1, backgroundColor: C.card },
  edge: { position: 'absolute', top: 0, bottom: 0, width: Border.thin, backgroundColor: C.border },
  head: { gap: 5 },
  // Over a corner of its picture, so that the names still start level.
  mine: { position: 'absolute', top: 6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.pill, backgroundColor: C.slab },
  mineText: { fontSize: 11, lineHeight: 15, color: C.textInverse },
  photo: plate(C),
  art: { height: 100, borderRadius: 14, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 3 },
  name: { fontSize: 13, lineHeight: 18, color: C.text },
  value: { fontSize: 14, lineHeight: 19 },
  fact: { alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  add: { alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: Tap.min, borderRadius: Tap.min / 2, backgroundColor: C.button },
  addText: { fontSize: 14, lineHeight: 19, color: C.text },
}));
