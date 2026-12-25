/**
 * The shop's tokens: type, space, depth, motion — and its colours, which are
 * written in `palette.ts` and handed on from here.
 *
 * Lifted from the website's globals.css, the reference for both:
 * automotive-pieces-auto.vercel.app.
 *
 * The tap sizes are not padding suggestions. 44 is the accessibility floor
 * for anything a finger touches; 48 is what a primary action gets.
 */

import { Platform, StyleSheet, type ViewStyle } from 'react-native';

import { Brand, type Palette, type Scheme } from './palette';

export * from './palette';

/**
 * The light a part is shot in: soft, from above, on a quiet ground. By day it
 * is nearly white. By night it is what keeps dark steel from sinking into a
 * dark page.
 */
export const studio = (C: Palette): ViewStyle => ({
  backgroundColor: C.stage,
  backgroundImage: `radial-gradient(circle at 50% 36%, ${C.stageLight} 0%, ${C.stage} 74%)`,
});

/** The same in a round disc (Accueil's families, the catalogue's). */
export const studioDisc = (C: Palette): ViewStyle => ({
  backgroundColor: C.disc,
  backgroundImage: `radial-gradient(circle at 50% 32%, ${C.discLight} 0%, ${C.disc} 78%)`,
});

/**
 * The launch screen's ground: the shop's darkest navy, the evening road of
 * the home behind it; black on a phone in its dark mode. The same values are
 * written in app.json for the native splash, which cannot import this file:
 * change both together, or the hand-over from the native splash to the
 * preloader shows a seam.
 */
export const LaunchGround: Record<Scheme, string> = { light: Brand.navy950, dark: '#000000' };

/**
 * The two families, with the weights the screens actually use.
 *
 * Montserrat for every Latin role — body, buttons, headings (October 2026,
 * the owner's call; it replaced Barlow, Barlow Semi Condensed and Archivo).
 * It sets about 15% wider than Barlow, which is why the type scale below is
 * a size smaller than the website's. Cairo for Arabic, because Montserrat
 * has no Arabic glyphs — under RTL the whole stack swaps, headings included,
 * which is what `familyFor` below is for.
 *
 * React Native does not synthesise a bold: setting `fontWeight: '700'` on a
 * face that was loaded as Regular gives a fake, badly spaced bold on Android
 * and is silently ignored on iOS. So a weight here is a separate loaded face
 * with its own name, and nothing in this app sets `fontWeight` — it picks a
 * family. The names match the keys in `useAppFonts`; a typo in one of them
 * falls back to the system face with no error anywhere, so they are written
 * once, here.
 *
 * Titles are a weight lighter than they were (December 2026, with the
 * neutral style): black on a pale page carries further than navy did, and
 * the page breathes. The heaviest is kept for the two words over the home's
 * photograph, which the owner's mock-up sets that way.
 */
export const Fonts = {
  body: 'Montserrat_400Regular',
  bodyMedium: 'Montserrat_500Medium',
  bodySemi: 'Montserrat_600SemiBold',
  display: 'Montserrat_600SemiBold',
  heading: 'Montserrat_600SemiBold',
  headingStrong: 'Montserrat_700Bold',
  hero: 'Montserrat_800ExtraBold',
  arabic: 'Cairo_400Regular',
  arabicSemi: 'Cairo_700Bold',
  arabicHeading: 'Cairo_800ExtraBold',
} as const;

export type FontRole = 'body' | 'bodyMedium' | 'bodySemi' | 'display' | 'heading' | 'headingStrong' | 'hero';

/**
 * The family for a role, in the language being rendered.
 *
 * Arabic gets Cairo for every role rather than only for body text. The first
 * draft swapped the body face and left the headings on Archivo, which has no
 * Arabic glyphs: every screen title rendered as boxes. Three weights of Cairo
 * do not map one-to-one onto six roles of three Latin families, and pretending
 * otherwise would be worse than this — the roles collapse onto the nearest
 * Cairo weight and the hierarchy survives.
 */
export function familyFor(role: FontRole, isArabic: boolean): string {
  if (!isArabic) return Fonts[role];
  switch (role) {
    case 'heading':
    case 'headingStrong':
    case 'hero':
      return Fonts.arabicHeading;
    case 'display':
    case 'bodySemi':
      return Fonts.arabicSemi;
    default:
      return Fonts.arabic;
  }
}

/**
 * Type sizes, in points.
 *
 * `lineHeight` is stated for every one of them. React Native's default
 * leading depends on the font's own metrics, and Cairo's are taller than
 * Barlow's — left to themselves, the same screen in Arabic came out about a
 * line and a half longer than in French and the last row fell under the tab
 * bar. Fixing the leading here makes the three languages lay out the same.
 */
export const Type = {
  /**
   * The headline on the navy hero.
   *
   * 26, not the 38 it started at. At 38 the home screen's two-line headline
   * wrapped to three and the hero took 45% of a 390pt phone before the
   * customer reached a single control — the desktop hero habit that a mobile
   * redesign exists to remove. A home screen's job is to get somebody moving,
   * and confidence here comes from the weight and the navy behind it rather
   * than from the point size.
   *
   * Leading is tight (31 on 26) because it is set in short stacked lines and
   * default leading pulls them apart until they stop reading as one object.
   */
  // A size under Barlow's, because Montserrat sets about 15% wider — at
  // Barlow's sizes the checkout button and the product price wrapped.
  hero: { fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  screenTitle: { fontSize: 26, lineHeight: 32 },
  sectionTitle: { fontSize: 19, lineHeight: 25 },
  rowTitle: { fontSize: 16, lineHeight: 21 },
  body: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  hint: { fontSize: 12, lineHeight: 17 },
} as const;

/**
 * Touch target sizes, in points. Not negotiable downwards.
 *
 * `compact` is 40 and the brief allows it for "inline secondary controls",
 * but nothing in this app uses it as the height of something a finger hits
 * any more — a sweep across seven viewports found filter chips, "Voir tout"
 * and the garage's row actions all sitting at 40, which is under the 44
 * accessibility floor whatever the control is called. It survives for insets
 * and for sizing things that are not targets.
 *
 * Anything pressable gets `min` at least, and a screen's one primary action
 * gets `primary`.
 */
export const Tap = {
  primary: 48,
  min: 44,
  compact: 40,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/**
 * Corner radii.
 *
 * Bigger than the first pass, and deliberately so: a 12pt radius on a phone
 * card reads as a 2018 list, and the shop's own storefront is softer than
 * that. The scale steps rather than drifting — a `sheet` beside a `card`
 * beside a `tile` should look like three sizes of the same idea, not three
 * separate decisions.
 *
 * `sheet` is the big one: a light panel that overlaps a navy hero. `hero` is
 * the bottom corners of the hero itself, slightly larger so the two nest
 * without the inner corner looking pinched.
 */
export const Radius = {
  chip: 999,
  tile: 18,
  card: 20,
  sheet: 28,
  hero: 32,
  pill: 999,
} as const;

/**
 * Depth, in two steps and no more.
 *
 * A card has no line round it: by day it is white on a page a shade darker,
 * and its shadow does the rest — faint, wide and without a colour, so it is
 * felt as distance rather than seen as grey. Every shadow is either "this
 * floats a little" or "this floats over everything"; there is no third.
 *
 * Android draws the same shadow as iOS: a box shadow, outside the view only.
 * Its `elevation` was a grey slab that hardened at the corners and showed
 * through anything translucent — the first thing that made the Android build
 * look cheaper than the iPhone's.
 */
export function shadow(y: number, radius: number, opacity: number, scheme: Scheme = 'light'): ViewStyle {
  // By night only what floats over something else casts one, and it takes more of it to be seen.
  const alpha = scheme === 'dark' ? Math.min(1, opacity * 4 + 0.12) : opacity;
  if (Platform.OS === 'android') {
    // iOS's shadowRadius is about half a CSS blur.
    return { boxShadow: `0px ${y}px ${radius * 2}px rgba(0,0,0,${alpha})` };
  }
  return { shadowColor: '#000000', shadowOffset: { width: 0, height: y }, shadowOpacity: alpha, shadowRadius: radius };
}

/** No shadow at all, on a view that had one. */
export const NoShadow: ViewStyle = Platform.OS === 'android' ? { boxShadow: [] } : { shadowOpacity: 0 };

const depth = (scheme: Scheme) => ({
  /** Cards and tiles resting on the background. On black there is nothing for a shadow to fall on: the card is lighter, and that is all. */
  resting: scheme === 'dark' ? NoShadow : shadow(2, 9, 0.05, scheme),
  /** The same on a card that clips what it holds: on the iPhone the other kind is clipped with it. */
  clipped: (scheme === 'dark' ? NoShadow : { boxShadow: '0px 2px 18px rgba(0,0,0,0.05)' }) as ViewStyle,
  /** A sheet overlapping a hero, or anything the eye should read as on top. */
  lifted: shadow(10, 28, 0.1, scheme),
});

export const Elevations: Record<Scheme, ReturnType<typeof depth>> = { light: depth('light'), dark: depth('dark') };

/**
 * How tall the tab bar is, before the home-indicator inset.
 *
 * One number, read by the navigator that draws the bar AND by every screen
 * that has to keep its last row out from under it. They were separate once
 * and the home screen's part-family rail spent a release half-hidden behind
 * the bar, because the bar knew its height and the scroll view did not.
 *
 * `useTabBarSpace` in hooks/ adds the safe-area inset and the breathing room;
 * screens should use that rather than this constant directly.
 *
 * The bar (components/tab-bar) is 66 tall, with 4 above it and at least 12
 * below, more on Android — the room that lets it read as lifted off the edge.
 */
export const TabBarHeight = 82;

/**
 * A phone's worth of width, centred, on anything wider.
 *
 * The app runs on tablets and in a browser during development, and a list of
 * makes stretched to 1400px is unreadable — the tap target for "Renault" ends
 * up a metre from the name. 800 is the website's own content width.
 */
export const MaxContentWidth = 800;

/**
 * Stroke weights.
 *
 * Three, because a border is either a hairline separating things that belong
 * together, a visible edge around a control, or a selection mark. `hairline`
 * is the platform's thinnest real line — 1 physical pixel, which is 0.33pt on
 * a 3x screen — and hard-coding 1 instead makes it three times too heavy on
 * exactly the devices the shop's customers carry.
 */
export const Border = {
  hairline: StyleSheet.hairlineWidth,
  thin: 1,
  selected: 1.5,
} as const;

/** Icon sizes, matched to the type they sit beside rather than picked freely. */
export const IconSize = {
  /** Inline with `hint` and `label`. */
  small: 14,
  /** Inline with `body` and `rowTitle`; the default. */
  medium: 18,
  /** A chevron at the end of a row, a tab bar glyph. */
  large: 20,
  /** Inside a soft square on a card. */
  feature: 22,
} as const;

/**
 * Motion.
 *
 * Fast, and fewer options than a design system usually ships, because motion
 * here is information rather than decoration: it says where a thing came from
 * and whether a tap registered. Anything above `slow` on a phone reads as the
 * app hesitating.
 *
 * `press` is deliberately near-instant. The one thing a tap must never do is
 * look dead, and a 200ms fade-in on a pressed state is long enough to feel
 * like lag on a mid-range Android.
 */
export const Motion = {
  press: 80,
  fast: 140,
  normal: 220,
  slow: 320,
  /** A sheet or a screen arriving. Slightly overshooting, never bouncy. */
  spring: { damping: 22, stiffness: 240, mass: 0.9 },
} as const;

/**
 * Stacking order, named so two overlays cannot quietly disagree.
 *
 * The gaps are 10 so something can be slipped between two layers later
 * without renumbering everything below it.
 */
export const ZIndex = {
  base: 0,
  sticky: 10,
  header: 20,
  sheet: 30,
  toast: 40,
} as const;

/**
 * The widths this app is actually used at.
 *
 * Not invented: these are the viewport widths of the handsets the shop's
 * customers carry, plus a tablet. `small` is the one that catches layout
 * bugs — a 320pt screen is where a two-column grid of tiles stops fitting and
 * a price runs into a badge.
 *
 * Used for judgement in a layout, never for a fixed width. Nothing in this
 * app should be sized in pixels when it could flex.
 */
export const Breakpoint = {
  /** iPhone SE 1st gen and similar. The floor. */
  small: 320,
  /** The common Android width. */
  standard: 360,
  /** iPhone 12–16 and most of the modern range. */
  large: 390,
  /** iPhone Pro Max. */
  xlarge: 430,
  /** Tablet, and the browser during development. */
  tablet: 768,
} as const;
