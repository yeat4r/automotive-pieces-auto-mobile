import { Feather } from '@expo/vector-icons';
import { memo } from 'react';
import { Text as Letters, View } from 'react-native';

import { productApi } from '@/api/product';
import type { SearchResult } from '@/api/search';
import { Border, familyFor, plate, Radius, studio, Tap, type ThemeColor } from '@/constants/theme';
import { useAddToCart } from '@/hooks/use-add-to-cart';
import { themed, useTheme } from '@/hooks/use-theme';
import type { DictKey } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/provider';
import { fitState, FIT_LOOK } from '@/lib/fit';
import { formatDT } from '@/lib/format';
import { fold, matched } from '@/lib/words';
import { useGarage } from '@/store/garage';
import { PartImage } from './part-image';
import { PressScale } from './press-scale';
import { Price } from './price';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

type Found = SearchResult['products'][number];

const STOCK: Record<Found['availability'], { tone: ThemeColor; key: DictKey }> = {
  IN_STOCK: { tone: 'success', key: 'stock.inStock' },
  ON_ORDER: { tone: 'cautionText', key: 'stock.onOrder' },
  UNAVAILABLE: { tone: 'textFaint', key: 'stock.unavailable' },
};

/** The picture, and where the words start. */
const ART = 60;
const EDGE = 12;
const INSET = EDGE + ART + 12;

/**
 * A part found by a search: a row, not a card, because results are read down
 * and weighed against each other, and five of them on the screen are worth
 * more than two.
 *
 * In the order it is decided in: what it is, with the words that were typed
 * set darker; whether it fits their car and whether the shop has it, on one
 * line; what it costs. The maker is named only when the part's own name does
 * not already. The "+" puts one in the basket from here, on the same terms
 * as every list (product-tile): not for a part that cannot be had, nor for
 * one known not to fit.
 *
 * The rows of a list share one card: `first` and `last` round its ends.
 */
export const ResultRow = memo(function ResultRow({ product, query, first, last, onOpen }: { product: Found; query: string; first: boolean; last: boolean; onOpen: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((s) => s.active?.engineId);
  const addToCart = useAddToCart();
  const quickAdd = product.availability !== 'UNAVAILABLE' && product.fitment !== 'DOES_NOT_FIT';
  const state = fitState(product);
  const stock = STOCK[product.availability];
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const maker = product.brand && !fold(product.name).includes(fold(product.brand)) ? product.brand : null;
  const said = product.match === 'reference' ? t('search.matchReference') : null;
  return (
    <View style={[styles.wrap, first && styles.first, last && styles.last]} testID="result-row">
      {first ? null : <View style={[styles.rule, rtl ? { marginRight: INSET } : { marginLeft: INSET }]} />}
      <ZoomLink href={{ pathname: '/produit/[slug]', params: { slug: product.slug } }} onOpen={onOpen}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={[said, maker, product.name, state ? t(FIT_LOOK[state].short) : null, t(stock.key), formatDT(product.price)].filter(Boolean).join(', ')}
          onPressIn={() => productApi.prefetch(product, engineId)}
          style={[styles.row, row, quickAdd && (rtl ? styles.roomLeft : styles.roomRight), first && styles.first, last && styles.last]}
          pressedStyle={styles.pressed}
          scaleTo={0.985}
        >
          <ZoomFrom style={[styles.art, product.imageUrl ? styles.photo : null]}>
            <PartImage slug={product.familySlug} imageUrl={product.imageUrl} size={product.imageUrl ? 52 : 46} />
          </ZoomFrom>
          <View style={styles.words}>
            {said ? (
              <Text variant="hint" tone={C.success} style={align}>
                {said}
              </Text>
            ) : null}
            {maker ? (
              <Text variant="hint" style={align} numberOfLines={1}>
                {maker}
              </Text>
            ) : null}
            {/* Never cut short: what tells two parts apart — "avant", "10W40", the reference — is at the end of the name. */}
            <Text style={[styles.name, align, { fontFamily: familyFor('body', rtl) }]} numberOfLines={5}>
              {matched(product.name, query).map((piece, i) =>
                piece.on ? (
                  <Letters key={i} style={{ fontFamily: familyFor('headingStrong', rtl) }}>
                    {piece.text}
                  </Letters>
                ) : (
                  piece.text
                ),
              )}
            </Text>
            <View style={[row, styles.facts]}>
              {state ? (
                <View style={[row, styles.fact]}>
                  <Feather name={FIT_LOOK[state].icon} size={13} color={C[FIT_LOOK[state].iconTone]} />
                  <Text variant="hint" tone={C[FIT_LOOK[state].tone]}>
                    {t(FIT_LOOK[state].short)}
                  </Text>
                </View>
              ) : null}
              <View style={[row, styles.fact]}>
                <View style={[styles.dot, { backgroundColor: C[stock.tone] }]} />
                <Text variant="hint" tone={C[stock.tone]}>
                  {t(stock.key)}
                </Text>
              </View>
            </View>
            <Price value={product.price} compareAt={product.compareAtPrice} />
          </View>
        </PressScale>
      </ZoomLink>
      {quickAdd ? (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={t('product.quickAdd', { name: product.name })}
          onPress={() => addToCart(product)}
          hitSlop={4}
          scaleTo={0.9}
          style={[styles.add, rtl ? { left: EDGE } : { right: EDGE }]}
          pressedStyle={{ backgroundColor: C.accentPressed }}
        >
          <Feather name="plus" size={20} color={C.onAccent} />
        </PressScale>
      ) : null}
    </View>
  );
});

const useStyles = themed(({ C }) => ({
  wrap: { backgroundColor: C.card },
  first: { borderTopLeftRadius: Radius.card, borderTopRightRadius: Radius.card },
  last: { borderBottomLeftRadius: Radius.card, borderBottomRightRadius: Radius.card },
  rule: { height: Border.hairline, backgroundColor: C.border },
  row: { alignItems: 'flex-start', gap: 12, padding: EDGE },
  pressed: { backgroundColor: C.surface },
  // The "+" stands at the foot of the row, clear of the words.
  roomRight: { paddingRight: Tap.min + EDGE + 6 },
  roomLeft: { paddingLeft: Tap.min + EDGE + 6 },
  photo: plate(C),
  art: { width: ART, height: ART, borderRadius: 14, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  words: { flex: 1, gap: 3 },
  name: { fontSize: 15, lineHeight: 20, color: C.text },
  facts: { alignItems: 'center', flexWrap: 'wrap', columnGap: 9 },
  fact: { alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  add: { position: 'absolute', bottom: EDGE, width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
}));
