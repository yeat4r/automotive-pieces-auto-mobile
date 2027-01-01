import type { Locale } from '@/i18n/locales';

/**
 * "89,000 DT" — money as Tunisia writes it, in all three languages.
 *
 * Three decimals: the dinar has 1 000 millimes, and a Tunisian price label,
 * receipt or bank statement prints all three. "89,00 DT" reads as foreign.
 * The comma is the decimal separator, thousands are split by a narrow
 * no-break space ("1 535,000 DT", as the website prints it), and "DT" is
 * not translated: it is what is on the shelf label and on the invoice
 * whatever the phone's language. `Price` sets the same figure
 * typographically; this is the plain-text form, for a total in a sentence or
 * an accessibility label.
 *
 * Wrapped in Unicode directional isolates (LRI … PDI). Inside an Arabic
 * sentence the bidi algorithm otherwise reorders "117,300 DT" into
 * "DT 117,300" — the Latin "DT" jumps to the far side of the number — and the
 * customer reads a figure laid out differently from the one on the invoice
 * and the shelf label. An isolate says "this run is left-to-right, keep it
 * whole" and changes nothing in French or English. Invisible characters, so
 * anything that compares amounts must compare numbers, never these strings.
 */
const LRI = '\u2066';
const PDI = '\u2069';
const THIN = '\u202f';

/** The whole dinars (grouped by thousands) and the three millimes digits. */
export function dinarParts(value: number): { whole: string; millimes: string } {
  const sign = value < 0 ? '-' : '';
  const total = Math.round(Math.abs(value) * 1000);
  const whole = String(Math.floor(total / 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
  return { whole: sign + whole, millimes: String(total % 1000).padStart(3, '0') };
}

export function formatDT(value: number): string {
  const { whole, millimes } = dinarParts(value);
  // A no-break space: "DT" alone at the start of a line is not an amount.
  return `${LRI}${whole},${millimes}\u00a0DT${PDI}`;
}

/**
 * A Latin run kept whole inside Arabic text: "1.5 dCi" stays "1.5 dCi"
 * rather than being laid out as "dCi 1.5" by the bidi algorithm. Car makes,
 * models and engine names are written in Latin letters in every language.
 */
export function ltr(text: string): string {
  return `${LRI}${text}${PDI}`;
}

/**
 * Which way a text on an Arabic page is read: a name in Latin letters, the
 * shop's own for its parts or a maker's for its engines, reads its own way
 * there too. Read the Arabic way, "1.4 TSI" was laid out "TSI 1.4", and
 * "Filtre à huile FEBI 26845", cut to fit, lost its first word and not its
 * last.
 */
export const reading = (text: string): 'ltr' | 'rtl' =>
  /[A-Za-zÀ-ɏ]/.test(text) && !/[\u0590-\u08FF]/.test(text) ? 'ltr' : 'rtl';

/** An editable amount, as typed in a staff field: "89,000", no grouping. */
export function amountText(value: number): string {
  return value.toFixed(3).replace('.', ',');
}

/** Arabic that opens on a figure ("22 ديسمبر 2026") would be read left to right wherever the box does not say otherwise: a widget. */
export function rtlText(text: string): string {
  return text ? `\u200f${text}` : text;
}

/**
 * A date as the customer reads it, in their language.
 *
 * `Intl` where the runtime has it — Hermes ships it — with the Latin digits
 * Tunisia uses on paper even in Arabic (`-u-nu-latn`), so an order date in
 * the Arabic app matches the one on the printed receipt. Falls back to the
 * ISO day if a runtime has no Intl at all, which is ugly and still true.
 */
export function formatDate(iso: string, locale: Locale, withTime = false): string {
  const date = new Date(iso);
  const tag = locale === 'ar' ? 'ar-TN-u-nu-latn' : locale === 'en' ? 'en-GB' : 'fr-FR';
  try {
    return new Intl.DateTimeFormat(tag, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

/** The same day in few letters: "8 janv.", and with its year where that is the point: "5 déc. 2027". */
export function shortDate(iso: string, locale: Locale, withYear = false): string {
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-TN-u-nu-latn' : locale === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/** Production years, only as the shop recorded them: "2004–2011", "depuis 2019", or nothing. */
export function yearSpan(
  from: number | null,
  to: number | null,
  t: (key: 'common.years' | 'common.yearsFrom', vars: Record<string, number>) => string,
): string | null {
  if (from && to) return t('common.years', { from, to });
  if (from) return t('common.yearsFrom', { from });
  return null;
}
