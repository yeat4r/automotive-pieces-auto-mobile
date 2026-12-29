import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import type { Product } from '@/api/catalogue';
import { productApi } from '@/api/product';
import { API_BASE_URL } from '@/constants/config';
import { Brand, familyFor, IconSize, Radius, Spacing, Tap, type ThemeColor } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { shortCarName } from '@/lib/car-name';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { formatDT } from '@/lib/format';
import { useI18n } from '@/i18n/provider';
import type { DictKey } from '@/i18n/dictionaries';
import { useGarage } from '@/store/garage';
import { PartImage } from './part-image';
import { PressScale } from './press-scale';
import { Price } from './price';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/**
 * One part in a list.
 *
 * Read top to bottom the way a customer decides: who made it, what it is,
 * whether it fits their car, what it costs, whether the shop has it. The
 * reference, the OEM numbers, the dimensions and the rest are real and are
 * not here — they belong on the part's own page, behind the decision this
 * card exists to support.
 *
 * The card opens the part's page. The "+" in its corner adds one to the
 * basket without leaving the list — the difference between adding three
 * filters in three taps and in nine.
 *
 * No "+" on two kinds of part. One the shop cannot source has nothing to add.
 * One listed as NOT fitting the customer's car must not go in the basket on
 * a single tap from a list: the product page asks first, and a shortcut
 * around that question would be the app quietly helping somebody buy the
 * wrong brake disc.
 *
 * The "+" is a sibling of the card's pressable area, not a child of it. On
 * the web build both render as <button>, and a button inside a button is
 * invalid HTML that browsers repair unpredictably.
 */
const STOCK: Record<Product['availability'], { icon: React.ComponentProps<typeof Feather>['name']; tone: ThemeColor; label: DictKey }> = {
  IN_STOCK: { icon: 'check', tone: 'success', label: 'stock.inStock' },
  ON_ORDER: { icon: 'clock', tone: 'cautionText', label: 'stock.onOrder' },
  UNAVAILABLE: { icon: 'slash', tone: 'textFaint', label: 'stock.unavailable' },
};

export function ProductCard({ product }: { product: Product }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((st) => st.active?.engineId);
  const addToCart = useAddToCart();
  const stock = STOCK[product.availability];
  const car = useGarage((st) => shortCarName(st.active, st.vehicles));
  // The verdict as a sentence naming THEIR car where there is one — the line
  // the brief puts straight under the name — quiet text, not another pill.
  const state = fitState(product);
  const fit = state
    ? {
        ...FIT_LOOK[state],
        text:
          state === 'FITS' && car
            ? t('product.fitsYour', { car })
            : state === 'DOES_NOT_FIT' && car
              ? t('product.notYour', { car })
              : t(FIT_LOOK[state].label),
      }
    : null;
  const quickAdd = product.availability !== 'UNAVAILABLE' && product.fitment !== 'DOES_NOT_FIT';
  // In stock or not — never how many (the owner's rule).
  const stockLine = t(stock.label);

  return (
    <View style={styles.card}>
      <ZoomLink href={{ pathname: '/produit/[slug]', params: { slug: product.slug } }}>
        <PressScale
          accessibilityRole="button"
          // One sentence for the whole card, in the order the eye reads it.
          accessibilityLabel={[product.brand, product.name, formatDT(product.price), stockLine]
            .filter(Boolean)
            .join(', ')}
          onPressIn={() => productApi.prefetch(product, engineId)}
          style={[styles.pressable, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          pressedStyle={styles.pressed}
          scaleTo={0.985}
        >
          <ZoomFrom style={styles.art}>
            {product.imageUrl ? (
              <Image
                source={{ uri: `${API_BASE_URL}${product.imageUrl}` }}
                style={styles.photo}
                contentFit="contain"
                // The part on a plain tile, never cropped to fill: a brake pad
                // cropped square loses the shape that identifies it.
                transition={120}
              />
            ) : (
              // Most of the catalogue. The family's own drawing rather than a
              // photograph of a different part — the shop's rule, and the same
              // answer the website gives.
              <PartImage slug={product.familySlug} size={48} />
            )}
          </ZoomFrom>

          <View style={styles.body}>
            {product.brand ? (
              <Text style={[styles.brand, { fontFamily: familyFor('display', rtl) }]} numberOfLines={1}>
                {product.brand.toUpperCase()}
              </Text>
            ) : null}

            {/* Three lines, not two. A part name's distinguishing word is
                usually at the end — "frein arrière SACHS" against "frein avant
                SACHS" — so clamping to two lines on a 320pt phone truncated
                exactly the word the customer needed. */}
            <Text variant="rowTitle" numberOfLines={3}>
              {product.name}
            </Text>

            {fit ? (
              <View style={[styles.fitRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Feather name={fit.icon} size={14} color={C[fit.iconTone]} />
                <Text variant="hint" tone={C[fit.tone]} numberOfLines={2} style={styles.fitText}>
                  {fit.text}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.foot,
                { flexDirection: rtl ? 'row-reverse' : 'row' },
                // Room for the "+" that sits over this corner — beside the
                // price, and tall enough that it never reaches up into the name.
                quickAdd && styles.footWithAdd,
                quickAdd && (rtl ? { paddingLeft: Tap.min + Spacing.two } : { paddingRight: Tap.min + Spacing.two }),
              ]}
            >
              <Price value={product.price} compareAt={product.compareAtPrice} />

              <View style={[styles.stock, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Feather name={stock.icon} size={IconSize.small} color={C[stock.tone]} />
                <Text variant="hint" tone={C[stock.tone]} numberOfLines={1}>
                  {/* A count, never urgency. "il ne reste que 2, dépêchez-vous"
                      is the thing this project does not do; the shop's own
                      low-stock threshold decides when the number is worth
                      printing at all. */}
                  {stockLine}
                </Text>
              </View>
            </View>
          </View>
        </PressScale>
      </ZoomLink>

      {quickAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('product.quickAdd', { name: product.name })}
          onPress={() => addToCart(product)}
          hitSlop={4}
          style={({ pressed }) => [
            styles.add,
            rtl ? { left: Spacing.three } : { right: Spacing.three },
            pressed && styles.addPressed,
          ]}
        >
          <Feather name="plus" size={IconSize.large} color={C.onAccent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  // No outline: a soft lift separates the cards, so a list of twenty reads
  // as twenty parts and not as a table of boxes.
  card: {
    borderRadius: Radius.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  brand: { fontSize: 12, lineHeight: 16, letterSpacing: 0.5, color: C.maker },
  fitRow: { alignItems: 'flex-start', gap: 6, paddingTop: 2 },
  fitText: { flexShrink: 1 },
  pressable: {
    borderRadius: Radius.card,
    gap: Spacing.three,
    padding: Spacing.three,
  },
  pressed: {
    backgroundColor: C.surface,
  },
  add: {
    position: 'absolute',
    bottom: Spacing.three,
    width: Tap.min,
    height: Tap.min,
    borderRadius: Radius.pill,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPressed: {
    backgroundColor: Brand.gold600,
  },
  art: {
    width: 72,
    height: 72,
    borderRadius: Radius.tile,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    // A compact, correctly proportioned tile — not a part floating in a
    // giant rectangle, which is what the old storefront cards did.
    flexShrink: 0,
  },
  photo: {
    width: '80%',
    height: '80%',
  },
  body: {
    flex: 1,
    gap: Spacing.one,
  },
  badgeRow: {
    paddingTop: Spacing.one,
  },
  foot: {
    alignItems: 'center',
    // The stock goes under a price that takes the line, with a larger text setting.
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  // The "+" is Tap.min tall and pinned to the card's bottom padding; a foot
  // at least that tall keeps it level with the price, clear of the name.
  footWithAdd: { minHeight: Tap.min + Spacing.two },
  stock: {
    alignItems: 'center',
    gap: Spacing.one,
    flexShrink: 0,
  },
}));
