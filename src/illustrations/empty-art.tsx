import emptyBasket from './drawn/empty-basket';
import noOrders from './drawn/no-orders';
import { Drawing } from './drawing';

/**
 * Drawings for empty screens, by the shop's artist, rather than a stock glyph
 * every app shares.
 */

/** The artist's drawings are 400 × 290; both keep that shape at any width. */
const DRAWN_RATIO = 290 / 400;

/**
 * An open shop box with nothing in it, the shop's name on its side — for an
 * order list with no orders yet. Drawn by the shop's artist
 * (assets/illustrations/no-orders.svg).
 */
export function NoOrdersArt({ width = 240 }: { width?: number }) {
  return <Drawing xml={noOrders} width={width} height={width * DRAWN_RATIO} />;
}

/**
 * The empty basket: a shop basket with nothing in it yet, and a brake disc
 * and a spark plug on their way in along dotted arcs. Drawn by the shop's
 * artist (assets/illustrations/empty-basket.svg).
 */
export function EmptyBasketArt({ width = 240 }: { width?: number }) {
  return <Drawing xml={emptyBasket} width={width} height={width * DRAWN_RATIO} />;
}
