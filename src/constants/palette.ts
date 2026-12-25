/**
 * The shop's colours: the brand's ramp, and what each is for by day and by
 * night. The ramp is lifted from the website's globals.css, value for value,
 * so a screen here and a page there cannot drift into two slightly different
 * navies. The website is the reference: automotive-pieces-auto.vercel.app.
 *
 * Plain values, nothing from React Native, so the tests can measure them
 * (lib/__tests__/theme.test.ts). Screens import them from `theme.ts`.
 *
 * One fact is load-bearing rather than decorative: gold500 on white is
 * 2.09:1 and fails WCAG AA for text. By day gold is a button's fill carrying
 * navy text, never text on white. The website shipped a gold eyebrow once
 * and had to take it back out.
 */

/** The brand ramp, whole. Prefer a semantic colour below where one exists. */
export const Brand = {
  navy950: '#081633',
  navy900: '#0f2352',
  navy800: '#16305f',
  navy700: '#1c3a70',
  navy600: '#274a87',
  navy400: '#6b83ad',
  navy300: '#9aabc8',
  navy50: '#eff3fa',
  gold600: '#e0ac00',
  gold500: '#fbc000',
  gold400: '#ffd23d',
  red600: '#c50e26',
  red500: '#e1112c',
  /**
   * The pressed state of a red button, which the shop's own palette has no
   * entry for.
   *
   * `globals.css` defines red-600 and red-500 and nothing darker, and the
   * website's destructive buttons are `bg-red-600 hover:bg-red-700` — so the
   * hover they actually render is Tailwind's stock red-700 rather than a shop
   * colour. This is that value, written down rather than invented, so the two
   * front doors darken a delete button to the same red. If the shop ever adds
   * a real red-700 to globals.css, this is the line that changes.
   */
  red700: '#b91c1c',
  white: '#ffffff',

  /**
   * Green, which is not in the brief's palette and is in the shop.
   *
   * `BRIEF.md` §4 lists navy, gold and red, and the website nonetheless
   * paints "En stock" and "Compatible" green in about a hundred places —
   * `AVAILABILITY_TONE` in its `lib/availability.ts` is the canonical one.
   * These are the Tailwind greens those classes resolve to, read off the
   * storefront rather than chosen here, because a success state the app
   * invented its own colour for would put the two front doors in different
   * skins on the one signal a parts shop cannot afford to get wrong.
   */
  green800: '#166534',
  green700: '#15803d',
  green600: '#16a34a',
  green200: '#bbf7d0',
  green50: '#f0fdf4',
} as const;

/** Day and night. The website has only the day; the night is the app's (the owner, December 24, 2026). */
export type Scheme = 'light' | 'dark';

/**
 * The day: white with a navy header, the website's own colours.
 *
 * Every colour a screen paints is named here for what it is *for*, and has a
 * night value below. `Brand` is for what does not change with the hour: the
 * navy panels, gold, white words on navy.
 */
const day = {
  text: Brand.navy900,
  /** Anything secondary: hints, counts, the line under a row. */
  textMuted: '#4b5563',
  /** The quietest words that are still words, 5.2:1 on white. Not for a disabled control: that one fades whole. */
  textFaint: '#636d80',
  /** On a navy surface, and on a red or a green one. */
  textInverse: Brand.white,
  /** A quieter line on navy, 9:1 on navy900. */
  textOnNavy: '#c9d3e6',

  /** The page. */
  background: Brand.white,
  /** A page that is itself tinted, so the white cards on it stand out. By night cards stand out on any page. */
  ground: Brand.navy50,
  /** What lies on the page: a card, a field, a sheet, a pill. White on white by day, a step lighter than the page by night. */
  card: Brand.white,
  /** A quiet fill, on the page or in a card: a search field, a tinted tile. */
  surface: Brand.navy50,
  /** A surface being pressed. A step further, never an opacity fade. */
  surfacePressed: '#e2e9f5',
  /** What stands on a surface: a disc behind an icon, a thumb in a switch. White by day, a step up by night. */
  raised: Brand.white,
  border: '#dbe3f0',
  /** The navy panel: a toast, an avatar, a header painted with the brand. White words on it, day and night. */
  surfaceBrand: Brand.navy900,
  surfaceBrandPressed: Brand.navy800,

  /** What is chosen: a chip, a radio, a step's number. Navy by day, light by night — always the strongest thing around it. */
  ink: Brand.navy900,
  onInk: Brand.white,

  /** The one accent. By day a fill only — never text on white; see above. */
  accent: Brand.gold500,
  accentPressed: Brand.gold600,
  /** Text and icons that sit ON the accent. */
  onAccent: Brand.navy900,

  /** A maker's name in the shop's red. */
  maker: Brand.red600,
  /** Red words and icons. */
  danger: Brand.red600,
  /** A red button, and pressed. See `Brand.red700`. White words on it. */
  dangerFill: Brand.red600,
  dangerPressed: Brand.red700,
  dangerSurface: '#fdf2f3',
  dangerBorder: '#f6d5d9',

  /** Yes: in stock, fits your car. Always with an icon — never colour alone. */
  success: Brand.green700,
  /** A green disc with a white tick. */
  successFill: Brand.green700,
  successSurface: Brand.green50,
  successBorder: Brand.green200,

  /** Careful: we do not know whether this fits. Gold, the shop's attention. */
  caution: Brand.gold600,
  /** Amber words: gold600 is 2.1:1 on white, this is 5.5:1. Icons keep the gold. */
  cautionText: '#8a6100',
  cautionSurface: '#fffbeb',
  cautionBorder: '#fde68a',

  /** An order moving along: neither good nor bad yet. */
  info: Brand.navy700,

  /** The ground a picture of a part stands on, and the light over it. See `studio`. */
  stage: Brand.navy50,
  stageLight: Brand.white,
  /** A card lying on the stage. */
  stageCard: 'rgba(255,255,255,0.92)',
  /** The same for a round disc on the page: plain white by day. */
  disc: Brand.white,
  discLight: Brand.white,
  /** White under a photograph or a drawing made for paper, day and night. */
  plate: Brand.white,
  /** A car make's mark, and its disc. */
  mark: Brand.navy950,
  markDisc: Brand.white,

  /** Frosted glass: the tab bar, a search box, the buttons over a page. `glassSolid` where the phone cannot blur. */
  glass: 'rgba(244,246,250,0.74)',
  glassSolid: 'rgba(244,246,250,0.97)',
  /** The line of light round it, and the brighter one along its top. */
  glassRim: 'rgba(255,255,255,0.9)',
  glassShine: 'rgba(255,255,255,0.85)',
  /** Its edge where it is drawn solid, on a page of its own colour. */
  glassEdge: 'rgba(15,35,82,0.08)',
  /** A finger on glass. */
  glassPressed: 'rgba(15,35,82,0.06)',
  /** The page's own colour, seen through: what a bar over a scrolling page lies on. `Solid` where the phone cannot blur. */
  veil: 'rgba(255,255,255,0.86)',
  veilSolid: 'rgba(255,255,255,0.97)',

  /** A switch, on and off. */
  switchOn: Brand.navy700,
  switchOff: '#c6d1e4',

  /** Streets before their map arrives. */
  mapGround: '#e6eaf0',
  /** Over a map's white paper: nothing by day. */
  mapShade: 'rgba(8,15,34,0)',

  /** Over a page with a sheet in front of it. */
  scrim: 'rgba(8,22,51,0.45)',
  /** Android's answer to a touch. */
  ripple: 'rgba(15,35,82,0.08)',
  /** The travelling light on a page that is loading. */
  shimmer: 'rgba(255,255,255,0.75)',

  /**
   * On the navy hero.
   *
   * Separate entries rather than reusing `textInverse` everywhere, because
   * the hero needs a second, quieter tone for the line under the headline
   * and plain white at 60% opacity is not it — a translucent white over
   * navy goes grey-blue and muddy. navy300 is the shop's own answer, and it
   * measures 6.9:1 on navy950.
   */
  heroTextMuted: Brand.navy300,
  /** A control sitting on the hero — a chip, a button. */
  heroSurface: Brand.navy800,
} as const;

export type Palette = { readonly [K in keyof typeof day]: string };
export type ThemeColor = keyof Palette;

/**
 * The night: the navy with the light turned down, not grey.
 *
 * The page is almost black and still blue, so the shop's navy panels stand on
 * it lit, and the studio renders — shot against the dark — look like what
 * they are. Depth is said by lightness: page, card, surface, pressed, each a
 * step up. Red and green are lifted until they read; gold is the shop's own,
 * and by night it may also be a word (10:1 on a card).
 *
 * Every pair a screen uses is measured in `lib/__tests__/theme.test.ts`.
 */
const night: Palette = {
  text: '#eef2fb',
  textMuted: '#a7b3cb',
  textFaint: '#8390ab',
  textInverse: Brand.white,
  textOnNavy: '#c9d3e6',

  background: '#070c18',
  ground: '#070c18',
  card: '#101930',
  surface: '#182340',
  surfacePressed: '#213056',
  raised: '#2a3a66',
  border: '#263353',
  surfaceBrand: '#1b2c56',
  surfaceBrandPressed: '#233869',

  ink: '#eef2fb',
  onInk: Brand.navy950,

  accent: Brand.gold500,
  accentPressed: Brand.gold400,
  onAccent: Brand.navy950,

  maker: '#ff7583',
  danger: '#ff8a95',
  dangerFill: Brand.red600,
  dangerPressed: Brand.red500,
  dangerSurface: '#33141c',
  dangerBorder: '#5c2430',

  success: '#4fd58a',
  successFill: '#15803d',
  successSurface: '#0c2b20',
  successBorder: '#1b5038',

  caution: Brand.gold500,
  cautionText: '#f3cf6b',
  cautionSurface: '#2c240c',
  cautionBorder: '#5a4814',

  info: '#b9c9ea',

  stage: '#121c36',
  stageLight: '#2a3c6b',
  stageCard: 'rgba(7,12,24,0.46)',
  disc: '#141e3a',
  discLight: '#2a3c6b',
  plate: Brand.white,
  mark: '#eef2fb',
  markDisc: '#1c294a',

  glass: 'rgba(20,29,56,0.68)',
  glassSolid: 'rgba(20,29,56,0.97)',
  glassRim: 'rgba(190,208,245,0.2)',
  glassShine: 'rgba(214,226,255,0.18)',
  glassEdge: 'rgba(190,208,245,0.16)',
  glassPressed: 'rgba(190,208,245,0.12)',
  veil: 'rgba(7,12,24,0.8)',
  veilSolid: 'rgba(7,12,24,0.97)',

  switchOn: '#3f74e0',
  switchOff: '#36456d',

  mapGround: '#1a2440',
  mapShade: 'rgba(8,15,34,0.36)',

  scrim: 'rgba(2,5,12,0.66)',
  ripple: 'rgba(190,208,245,0.12)',
  shimmer: 'rgba(150,176,232,0.16)',

  heroTextMuted: Brand.navy300,
  heroSurface: Brand.navy800,
};

export const Palettes: Record<Scheme, Palette> = { light: day, dark: night };
