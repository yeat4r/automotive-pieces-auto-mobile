import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager, Platform } from 'react-native';

import { refreshAll } from '@/api/refresh';
import { setDataLocale } from './data-locale';
import type { DictKey } from './dictionaries';
import { DEFAULT_LOCALE, isRTL, pickLocale, type Locale } from './locales';
import { translator } from './translate';

/** Where the chosen language is kept; a widget redrawn with the app closed reads it too (src/widgets). */
export const LOCALE_KEY = 'apa-locale';

type I18n = {
  locale: Locale;
  /** True for Arabic. Read it for layout direction and for the font stack. */
  rtl: boolean;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  setLocale: (locale: Locale) => void;
  /** The system is mirroring this run on top of the app — once, after an update from a version that asked it to. */
  needsRestartForRTL: boolean;
};

const Ctx = createContext<I18n | null>(null);

/**
 * The app turns itself round for Arabic; the system must not do it as well.
 *
 * Every row here writes its own direction from `rtl`, and every `left` its
 * `right`. React Native can also mirror a whole app by itself, from the
 * phone's language or because it was told to (`forceRTL`), and it was told
 * to: once restarted, each row was turned twice and stood the French way
 * round again, the logo and "Accueil" on the left of an Arabic screen
 * (found December 2026). One of the two has to go, and the app's own
 * works the moment the language is picked, with no restart.
 *
 * The same is set in the native projects (expo-localization in app.json);
 * these calls are for Expo Go, and undo what an earlier version stored.
 */
if (Platform.OS !== 'web') {
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
}

/**
 * Language, and the one genuinely awkward thing about it.
 *
 * Translating text is the easy half. Arabic also flips the layout: the back
 * chevron points the other way, a list row's chevron moves to the left, and
 * every `marginLeft` in the app has to become a `marginRight`. The
 * components do that themselves from the `rtl` flag — `writingDirection`,
 * `flexDirection`, `textAlign` — so a language switch is seen at once, in
 * the middle of whatever the customer was doing.
 */
export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Arabic on an Arabic phone, French otherwise (locales.pickLocale). A
  // Tunisian phone set to Arabic should not have to find the setting.
  const [locale, setLocaleState] = useState<Locale>(() =>
    pickLocale(Localization.getLocales().map((l) => l.languageTag)),
  );
  const [restored, setRestored] = useState(false);

  // The shop's data follows the language too (category names, i18n/
  // data-locale): set before children render, and on a change every mounted
  // screen re-reads — from the cache, so a language switch costs no request.
  setDataLocale(locale);
  // On the web build, the page says which language it is in and which way
  // it reads — for screen readers, the browser's translate offer, and the
  // bidi of any text the app does not isolate itself.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.documentElement.dir = isRTL(locale) ? 'rtl' : 'ltr';
    // The page says how it reads; the boxes in it are the app's to turn (see above).
    document.body.style.direction = 'ltr';
  }, [locale]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void refreshAll({ hard: false });
  }, [locale]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LOCALE_KEY)
      .then((saved) => {
        if (cancelled) return;
        if (saved === 'fr' || saved === 'ar' || saved === 'en') setLocaleState(saved);
      })
      // A phone whose storage refuses to read is not a reason to show nothing.
      // The device language is a good enough answer and the customer can
      // change it again.
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setRestored(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_KEY, next).catch(() => undefined);
  }, []);

  const value = useMemo<I18n>(() => {
    const rtl = isRTL(locale);
    return { locale, rtl, setLocale, needsRestartForRTL: needsRestart(), t: translator(locale) };
  }, [locale, setLocale]);

  // Until storage has answered, render nothing. The gap is one frame or two,
  // and the alternative is the first screen appearing in French and visibly
  // re-rendering into Arabic, which reads as the app forgetting the setting.
  if (!restored) return null;

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Is the system still mirroring this run of the app? Only on a phone whose
 * last launch asked for it, by an earlier version: the next launch is right.
 *
 * `I18nManager.isRTL` does not exist on react-native-web, which exposes only
 * `getConstants()`; and a browser has nothing to restart.
 */
function needsRestart(): boolean {
  if (Platform.OS === 'web') return false;
  return I18nManager.getConstants().isRTL;
}

/** The same, or null outside the provider — for the error screen, which may replace it. */
export function useMaybeI18n(): I18n | null {
  return useContext(Ctx);
}

export function useI18n(): I18n {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n was called outside I18nProvider');
  return ctx;
}

export { DEFAULT_LOCALE };
export type { Locale, DictKey };
