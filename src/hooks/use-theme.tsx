import { DarkTheme, DefaultTheme, ThemeProvider as NavigationTheme } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';

import { Elevations, Palettes, shadow, type Palette, type Scheme } from '@/constants/theme';
import { paintSystemButtons } from '@/lib/system-buttons';
import { useAppearance } from '@/store/appearance';

export type Theme = {
  scheme: Scheme;
  dark: boolean;
  /** The colours of the hour. */
  C: Palette;
  Elevation: (typeof Elevations)[Scheme];
  /** A shadow of its own, for the few that need one. */
  shadow: (y: number, radius: number, opacity: number) => ReturnType<typeof shadow>;
};

const make = (scheme: Scheme): Theme => ({
  scheme,
  dark: scheme === 'dark',
  C: Palettes[scheme],
  Elevation: Elevations[scheme],
  shadow: (y, radius, opacity) => shadow(y, radius, opacity, scheme),
});

const THEMES: Record<Scheme, Theme> = { light: make('light'), dark: make('dark') };

const Hour = createContext<Theme>(THEMES.light);

/** The colours to paint with now. A component that reads them repaints when the hour changes. */
export function useTheme(): Theme {
  return useContext(Hour);
}

type Sheet = Parameters<typeof StyleSheet.create>[0];

/**
 * A style sheet that knows day from night.
 *
 *     const useStyles = themed(({ C }) => ({ card: { backgroundColor: C.card } }));
 *     …
 *     const styles = useStyles();
 *
 * Each of the two is made once, the first time it is worn, and kept: a screen
 * drawn at night costs what it cost by day.
 */
export function themed<const S extends Sheet>(sheet: (theme: Theme) => S & Sheet): () => Readonly<S> {
  const made: Partial<Record<Scheme, Readonly<S>>> = {};
  return function useThemedStyles() {
    const theme = useContext(Hour);
    return (made[theme.scheme] ??= StyleSheet.create(sheet(theme)) as Readonly<S>);
  };
}

/** What the customer chose, or what the phone says when they left it to the phone. */
export function useScheme(): Scheme {
  const choice = useAppearance((s) => s.choice);
  const phone = useColorScheme();
  if (choice !== 'auto') return choice;
  return phone === 'dark' ? 'dark' : 'light';
}

/**
 * Day or night for everything under it, and for what the app does not draw:
 * the keyboard, the system's own bar, menus and alerts, the page behind the
 * page, and the browser on the web build.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const choice = useAppearance((s) => s.choice);
  const scheme = useScheme();
  const theme = THEMES[scheme];

  // The system's own surfaces follow the choice, not only the phone. The web has no such call.
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(choice);
  }, [choice]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      document.documentElement.style.colorScheme = scheme;
      document.documentElement.dataset.theme = scheme;
      document.body.style.backgroundColor = theme.C.background;
      return;
    }
    // Behind the screens: what shows for a frame while one slides over another or the keyboard moves.
    void SystemUI.setBackgroundColorAsync(theme.C.background).catch(() => undefined);
    paintSystemButtons(theme.dark ? 'light' : 'dark');
  }, [scheme, theme]);

  // What the navigator paints by itself: a card before its screen, a header before its options.
  const navigation = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: theme.C.background, card: theme.C.background, text: theme.C.text, border: theme.C.border, primary: theme.C.text },
    };
  }, [theme]);

  return (
    <Hour.Provider value={theme}>
      <NavigationTheme value={navigation}>{children}</NavigationTheme>
    </Hour.Provider>
  );
}
