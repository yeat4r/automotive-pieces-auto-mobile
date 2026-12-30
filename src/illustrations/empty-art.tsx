import noOrders from './drawn/no-orders';
import panier from './drawn/panier';
import { Drawing } from './drawing';

/**
 * Drawings for empty screens, by the shop's artist, rather than a stock glyph
 * every app shares.
 */

/** The artist's drawings are 400 × 290, and keep that shape at any width. */
const DRAWN_RATIO = 290 / 400;

/**
 * An open shop box with nothing in it, the shop's name on its side — for an
 * order list with no orders yet. Drawn by the shop's artist
 * (assets/illustrations/no-orders.svg).
 */
export function NoOrdersArt({ width = 240 }: { width?: number }) {
  return <Drawing xml={noOrders} width={width} height={width * DRAWN_RATIO} />;
}

/** Its height over its width. */
export const BASKET_RATIO = 216 / 236;

/**
 * The shop's basket with nothing in it, alone: what the artist drew falling
 * in (`empty-basket.svg`) is the shop's own families, which can be opened
 * (ui/basket-scene).
 */
export function BasketArt({ width }: { width: number }) {
  return <Drawing xml={panier} width={width} height={width * BASKET_RATIO} />;
}
