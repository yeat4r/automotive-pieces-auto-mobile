import { makeMutable } from 'react-native-reanimated';
import { create } from 'zustand';

import type { Rect } from '@/lib/where';

/**
 * Whether the launch screen has gone, or is going, and where the shop's logo
 * is on the page under it, for a page that has one at its top: the launch
 * screen's name goes there (components/head-logo). Asked for when it leaves,
 * and not before: a page is still being laid out while it is up.
 */
export const useLaunch = create<{ over: boolean; logo: (() => Promise<Rect | null>) | null }>()(() => ({ over: false, logo: null }));

/** How long it takes, from the launch screen starting to go to the last piece of the page in its place. */
export const COMING = 1200;
/** And to the launch screen's name lying on the page's own logo, which is the one seen from here on. */
export const LANDED = 760;

/**
 * One clock for all of it, 0 to 1 over `COMING`, started once. The name on
 * its way to the logo, the dark opening, the photograph, the cards, the white
 * sheet: each reads where it is from here, on the drawing thread, so there is
 * no moment where one waits for another. 1 once it has all come in.
 */
export const launchClock = makeMutable(0);
