import { isRunningInExpoGo } from 'expo';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useId } from 'react';
import { Platform } from 'react-native';
import { create } from 'zustand';

type Ink = 'light' | 'dark';

/** What every `Clock` on the screen asks for, the last one mounted at the end: it is the one in front. */
const useAsked = create<{ asked: { id: string; ink: Ink }[] }>()(() => ({ asked: [] }));

/**
 * An iPhone's own build asks the page in front for the colour of its clock
 * (react-native-screens, `statusBarStyle` on a screen) and no longer hears
 * `StatusBar`: Expo SDK 58 builds with `UIViewControllerBasedStatusBarAppearance`
 * on. Told nothing, it takes the appearance of whatever iOS drew last
 * (`UITraitCollection.currentTraitCollection`), the phone's or the app's: on
 * a phone in its dark mode with the app kept light, the clock was black over
 * the basket and white, on white, over the garage (the owner's screenshots,
 * December 30, 2026). Expo Go is built the old way, and refuses the new one
 * with an error in red.
 */
const BY_PAGE = Platform.OS === 'ios' && !isRunningInExpoGo();

/**
 * The colour of the clock and the battery over a page: `light` on a dark
 * picture, `dark` on a pale page. The page in front has the last word, so one
 * that stays mounted under another draws it only while it is in focus.
 *
 * Said twice, for the two that listen: `StatusBar` for Android and Expo Go,
 * and the root stack for the rest (`useClock`, app/_layout).
 */
export function Clock({ style }: { style: Ink }) {
  const id = useId();
  useEffect(() => {
    if (!BY_PAGE) return;
    useAsked.setState(({ asked }) => ({ asked: asked.some((a) => a.id === id) ? asked.map((a) => (a.id === id ? { id, ink: style } : a)) : [...asked, { id, ink: style }] }));
  }, [id, style]);
  useEffect(() => () => useAsked.setState(({ asked }) => ({ asked: asked.filter((a) => a.id !== id) })), [id]);
  return <StatusBar style={style} />;
}

/** For the root stack's screens: what the page in front asked for. Nothing where the phone listens to `StatusBar`. */
export function useClock(): { statusBarStyle?: Ink } {
  const ink = useAsked((s) => s.asked.at(-1)?.ink);
  return ink ? { statusBarStyle: ink } : {};
}
