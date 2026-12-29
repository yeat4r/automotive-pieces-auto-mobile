import { PixelRatio, Platform, useWindowDimensions } from 'react-native';

/**
 * How far a text follows the phone's own "larger text": the smaller it is,
 * the further, because it is the small ones that cannot be read. A title of
 * 26 is legible already; at twice its size it is one word to a line and the
 * page under it is gone. The phone's own apps do the same.
 */
export const growth = (size: number) => (size >= 24 ? 1.3 : size >= 18 ? 1.5 : size >= 14 ? 1.8 : 2);

/** For words in a piece of fixed size, which grow as far as it has room. */
export const HELD = 1.15;

/**
 * A browser gives its reader's text size to the page, and not to React
 * Native's texts, which are in pixels: read here once, for ui/text to give.
 */
const BROWSER = Platform.OS === 'web' && typeof document !== 'undefined' ? Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1) : 1;

/** What the phone asks for: 1 as it comes, 1.35 at the end of the usual slider, up to 3 in the accessibility settings. */
export const textScale = () => (Platform.OS === 'web' ? BROWSER : PixelRatio.getFontScale());

/** The same for a layout that makes room for it, followed if it is changed while the app is open. */
export function useTextScale(): number {
  const { fontScale } = useWindowDimensions();
  return Platform.OS === 'web' ? BROWSER : (fontScale ?? 1);
}
