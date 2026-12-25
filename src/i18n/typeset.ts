import type { Locale } from './locales';

const NBSP = '\u00a0';

/**
 * French punctuation, set as French sets it: what stands after a space — the
 * question mark, the colon, the closing guillemet — never starts a line
 * alone, and a figure never parts from its unit.
 *
 * Done here, once, for every string of the app, so that nobody has to type an
 * invisible character in a dictionary, or remember to. A no-break space of
 * the full width: the narrow one is not in the app's typeface.
 */
export function typeset(text: string, locale: Locale): string {
  if (locale !== 'fr') return text;
  return text
    .replace(/ ([?!:;»])/g, `${NBSP}$1`)
    .replace(/« /g, `«${NBSP}`)
    .replace(/(\d|\}) (DT|km|mois|jours?|ch|h|%)(?![\p{L}])/gu, `$1${NBSP}$2`);
}
