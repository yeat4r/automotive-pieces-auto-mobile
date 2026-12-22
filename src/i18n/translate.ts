import { dictionary, type DictKey } from './dictionaries';
import type { Locale } from './locales';
import { pluralize } from './plural';

export type Translate = (key: DictKey, vars?: Record<string, string | number>) => string;

/**
 * The dictionary of one language as a function — what `useI18n().t` is, for
 * the places that have no provider above them: a widget redrawn by the
 * phone while the app is closed.
 */
export function translator(locale: Locale): Translate {
  const strings = dictionary(locale);
  return (key, vars) => {
    const base = strings[key];
    if (!vars) return base;
    // Plural forms first (i18n/plural): Arabic's six, French/English "(s)".
    const raw = pluralize(base, locale, vars);
    // `{n}` and friends. A variable with no value is left as it was
    // written rather than rendered as "undefined" — a visible `{n}` is a
    // bug report, and "undefined pièces" is a lie about the catalogue.
    return raw.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
  };
}
