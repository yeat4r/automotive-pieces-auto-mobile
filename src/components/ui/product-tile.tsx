import { Feather } from '@expo/vector-icons';
import { useRef } from 'react';
import { StyleSheet, View, type HostInstance, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import type { Product } from '@/api/catalogue';
import { productApi } from '@/api/product';
import { useGarage } from '@/store/garage';
import { familyFor, plate, Radius, Spacing, studio, Tap, type ThemeColor } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { usePickUp } from '@/store/peek';
import { AddButton, DEPTH } from './add-button';
import { PartImage } from './part-image';
import { PressScale } from './press-scale';
import { Price } from './price';
import { Ghost, Skeleton } from './skeleton';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/**
 * A part as a half-width tile — the reference's "Nos produits" grid.
 *
 * Picture on top (the shop's photo, else the family's illustration), the
 * maker in red capitals, the name, then one short verdict line and the
 * price with its stock. The verdict is the same four states as the full
 * badge, shortened to fit a column, and a tile never drops it: in a grid
 * it is the one thing that separates two parts that look alike.
 *
 * A "+" on the picture's corner adds one without leaving the grid, and says
 * from then on how many are in the basket (ui/add-button) — beside the
 * tile's own button, never inside it, and absent for a part that cannot be
 * bought or is known not to fit (that one needs the product page's
 * explanation). On the picture and not at the foot, where it stood on the
 * end of a long price.
 *
 * Held, it comes up off the page with what can be done with it (components/peek).
 *
 * `shade` is how clearly what is written on it can be read, for a list that
 * is about to be another one (ui/product-grid). The card itself stays: only
 * its words and its picture give way.
 */
const STOCK: Record<Product['availability'], { tone: ThemeColor; key: DictKey }> = {
  IN_STOCK: { tone: 'success', key: 'stock.inStock' },
  ON_ORDER: { tone: 'cautionText', key: 'stock.onOrder' },
  UNAVAILABLE: { tone: 'textFaint', key: 'stock.unavailable' },
};

/** The picture's height, and how far in from its corner the "+" stands. */
const ART = 116;
const IN = 6;
/** How long it is held before it comes up. */
export const HOLD = 320;

export function ProductTile({
  product,
  maker = true,
  verdict = true,
  shade,
}: {
  product: Product;
  /** Off on a maker's own page, where every part is its. */
  maker?: boolean;
  /** Off on the page of the parts that fit, which says so once: a screen reader still hears it on each. */
  verdict?: boolean;
  shade?: AnimatedStyle<ViewStyle>;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((st) => st.active?.engineId);
  const picture = useRef<HostInstance>(null);
  const { place, up, pickUp } = usePickUp(product);
  const quickAdd = product.availability !== 'UNAVAILABLE' && product.fitment !== 'DOES_NOT_FIT';
  const state = fitState(product);
  const fit = state ? { icon: FIT_LOOK[state].icon, iconTone: FIT_LOOK[state].iconTone, tone: FIT_LOOK[state].tone, key: FIT_LOOK[state].short } : null;
  const stock = STOCK[product.availability];
  // In stock or not — never how many (the owner's rule).
  const stockLine = t(stock.key);
  const start = { alignItems: rtl ? ('flex-end' as const) : ('flex-start' as const) };
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };

  return (
    <View ref={place} collapsable={false} style={[styles.wrap, up && styles.up]}>
      <ZoomLink href={{ pathname: '/produit/[slug]', params: { slug: product.slug } }}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={[product.brand, product.name, fit ? t(fit.key) : null, stockLine].filter(Boolean).join(', ')}
          onPressIn={() => productApi.prefetch(product, engineId)}
          onLongPress={pickUp}
          delayLongPress={HOLD}
          accessibilityActions={[{ name: 'longpress', label: t('peek.more') }]}
          onAccessibilityAction={pickUp}
          style={styles.tile}
          pressedStyle={styles.pressed}
        >
          <Animated.View style={[styles.inside, shade]}>
            <ZoomFrom picture={picture} style={[styles.art, product.imageUrl ? styles.photo : null]}>
              <PartImage slug={product.familySlug} imageUrl={product.imageUrl} size={96} label={product.name} tagIllustration plate />
            </ZoomFrom>
            <View style={[styles.body, start]}>
              {maker && product.brand ? (
                <Text style={[styles.brand, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
                  {product.brand.toUpperCase()}
                </Text>
              ) : null}
              <Text style={[styles.name, { fontFamily: familyFor('bodySemi', rtl) }]} numberOfLines={3}>
                {product.name}
              </Text>
              {fit && verdict ? (
                <View style={[row, styles.line]}>
                  <Feather name={fit.icon} size={13} color={C[fit.iconTone]} />
                  <Text variant="hint" tone={C[fit.tone]} numberOfLines={1}>
                    {t(fit.key)}
                  </Text>
                </View>
              ) : null}
              <View style={[styles.foot, start]}>
                <View style={styles.price}>
                  <Price value={product.price} compareAt={product.compareAtPrice} />
                </View>
                <View style={[row, styles.line]}>
                  <View style={[styles.dot, { backgroundColor: C[stock.tone] }]} />
                  <Text variant="hint" tone={C[stock.tone]} numberOfLines={1} style={styles.shrink}>
                    {stockLine}
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>
        </PressScale>
      </ZoomLink>
      {quickAdd ? (
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, shade]}>
          <AddButton product={product} picture={picture} style={styles.add} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** The same card before anything is known of the part: where the picture and the words will be. */
export function GhostTile() {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={styles.wrap}>
      <View style={styles.tile}>
        <Ghost style={styles.inside}>
          <Skeleton style={styles.ghostArt} />
          <View style={[styles.body, styles.ghostWords, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
            <Skeleton style={{ width: '32%', height: 10, borderRadius: 5 }} />
            <Skeleton style={{ width: '94%', height: 13, borderRadius: 6 }} />
            <Skeleton style={{ width: '62%', height: 13, borderRadius: 6 }} />
            <Skeleton style={{ width: '54%', height: 20, borderRadius: 7, marginTop: 5 }} />
            <Skeleton style={{ width: '38%', height: 11, borderRadius: 5 }} />
          </View>
        </Ghost>
      </View>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  wrap: { flex: 1 },
  // Held under the finger (components/peek): its place is kept.
  up: { opacity: 0 },
  add: { top: Spacing.two + ART - Tap.min - DEPTH - IN, left: Spacing.two + IN, right: Spacing.two + IN },
  tile: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: Radius.tile,
    padding: Spacing.two,
    ...Elevation.resting,
  },
  inside: { gap: Spacing.two },
  pressed: { backgroundColor: C.surface },
  photo: plate(C),
  art: {
    height: ART,
    borderRadius: 14,
    ...studio(C),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  body: { gap: 3, paddingHorizontal: Spacing.one, paddingBottom: Spacing.one },
  brand: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4, color: C.maker },
  name: { fontSize: 14, lineHeight: 18, color: C.text },
  line: { alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  price: { paddingTop: 2 },
  foot: { alignSelf: 'stretch', gap: 3 },
  shrink: { flexShrink: 1 },
  ghostArt: { height: ART, borderRadius: 14 },
  ghostWords: { gap: 9, paddingTop: 3, paddingBottom: Spacing.two },
}));
