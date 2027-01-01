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

/** Day and night. The website has only the day; the night is the app's (the owner, December 2026). */
export type Scheme = 'light' | 'dark';

/**
 * The day: a page a shade off white, white cards floating on it, black words
 * (the owner, December 25, 2026, after two pictures they sent: a calendar
 * and a receipt). No line round a card and no blue in a grey; what is quiet
 * is said by a lighter word, not by a colour.
 *
 * The brand is what stands out from that: gold for the one thing to do, navy
 * in the logo, the drawings and the dials, and the evening road, which is a
 * photograph.
 *
 * Every colour a screen paints is named here for what it is *for*, and has a
 * night value below. `Brand` is for what does not change with the hour.
 */
const day = {
  text: '#0a0a0b',
  /** Anything secondary: hints, counts, the line under a row. */
  textMuted: '#636366',
  /** The quietest words that are still words, 4.7:1 on the page. Not for a disabled control: that one fades whole. */
  textFaint: '#6e6e73',
  /** On a photograph, a dark pill, a red or a green button. */
  textInverse: Brand.white,
  /** A quieter line on the same. */
  onDarkMuted: '#d1d1d6',

  /** The page. */
  background: '#f7f7f8',
  /** What lies on the page: a card, a field, a sheet, a pill. White by day, a step lighter than the page by night. */
  card: Brand.white,
  /** A quiet fill, on the page or in a card: a search field, a tinted tile. */
  surface: '#f3f3f5',
  /** A surface being pressed. A step further, never an opacity fade. */
  surfacePressed: '#e4e4e8',
  /** What stands on a surface: a disc behind an icon, a thumb in a switch. White by day, a step up by night. */
  raised: Brand.white,
  /** The second of two buttons: a grey that shows on the page and on a card alike. */
  button: '#e9e9ed',
  buttonPressed: '#dfdfe4',
  /** The side of it, seen under its face: a button is a key that goes down (components/ui/key). */
  buttonEdge: '#cfcfd5',
  /** A hairline between two rows, the edge of a field. Never round a card: a card is its own colour and its shadow. */
  border: '#e5e5ea',
  /** What is dark at any hour: a message at the foot of the screen, an avatar. White words on it. */
  slab: '#1c1c1e',
  slabPressed: '#3a3a3c',
  /** The disc behind somebody's initials. */
  avatar: Brand.navy800,
  /** The ground a night photograph stands on, and fades into. The shop's navy under the evening road; black by night. */
  deep: Brand.navy950,

  /** What is chosen: a chip, a radio, a step's number. Black by day, light by night — always the strongest thing around it. */
  ink: '#0a0a0b',
  onInk: Brand.white,

  /** The one accent. By day a fill only — never text on white; see above. */
  accent: Brand.gold500,
  accentPressed: '#f4b800',
  /** The side of a gold key. */
  accentEdge: '#cf9800',
  /** Text and icons that sit ON the accent. */
  onAccent: '#0a0a0b',

  /** A maker's name in the shop's red. */
  maker: Brand.red600,
  /** Red words and icons. */
  danger: Brand.red600,
  /** A red button, and pressed. See `Brand.red700`. White words on it. */
  dangerFill: Brand.red600,
  dangerPressed: Brand.red700,
  dangerEdge: '#8c0b1c',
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
  stage: '#ededf0',
  stageLight: Brand.white,
  /** A card lying on the stage. */
  stageCard: 'rgba(255,255,255,0.92)',
  /** The same for a round disc on the page: plain white by day. */
  disc: Brand.white,
  discLight: Brand.white,
  /** White under a photograph or a drawing made for paper, day and night. */
  plate: Brand.white,
  /** A car make's mark, and its disc. */
  mark: '#0a0a0b',
  markDisc: Brand.white,

  /** Frosted glass: the tab bar, a search box, the buttons over a page. `glassSolid` where the phone cannot blur. */
  glass: 'rgba(252,252,253,0.76)',
  glassSolid: 'rgba(252,252,253,0.98)',
  /** The line of light round it, and the brighter one along its top. */
  glassRim: 'rgba(255,255,255,0.9)',
  glassShine: 'rgba(255,255,255,0.85)',
  /** Its edge where it is drawn solid, on a page of its own colour. */
  glassEdge: 'rgba(0,0,0,0.06)',
  /** A finger on glass. */
  glassPressed: 'rgba(0,0,0,0.06)',
  /** The page's own colour, seen through: what a bar over a scrolling page lies on. `Solid` where the phone cannot blur. */
  veil: 'rgba(247,247,248,0.84)',
  veilSolid: 'rgba(247,247,248,0.97)',

  /** A switch, on and off. */
  switchOn: '#34c759',
  switchOff: '#d8d8dc',

  /** Streets before their map arrives. */
  mapGround: '#e9e9ec',
  /** Over a map's white paper: nothing by day. */
  mapShade: 'rgba(0,0,0,0)',

  /** Over a page with a sheet in front of it. */
  scrim: 'rgba(0,0,0,0.38)',
  /** Android's answer to a touch. */
  ripple: 'rgba(0,0,0,0.07)',
  /** The travelling light on a page that is loading. */
  shimmer: 'rgba(255,255,255,0.8)',
} as const;

export type Palette = { readonly [K in keyof typeof day]: string };
export type ThemeColor = keyof Palette;

/**
 * The night: black. #000000, not navy and not almost (the owner, December 25,
 * 2026), so that on an OLED phone the page is the phone switched off and what
 * lies on it is all there is to see.
 *
 * Every grey here is a grey: no blue in it. Depth is said by lightness —
 * page, card, surface, pressed, raised, each a step up — and never by a
 * shadow, which black does not show. The card's grey is measured off the
 * picture the owner sent. The colours left are the ones that mean something:
 * gold for the one thing to do, green for yes, red for no.
 *
 * Every pair a screen uses is measured in `lib/__tests__/theme.test.ts`, and
 * so is the black.
 */
const night: Palette = {
  text: '#f5f5f7',
  textMuted: '#aeaeb2',
  textFaint: '#9c9ca1',
  textInverse: Brand.white,
  onDarkMuted: '#d1d1d6',

  background: '#000000',
  card: '#212121',
  surface: '#2f2f31',
  surfacePressed: '#3a3a3c',
  raised: '#404043',
  button: '#333335',
  buttonPressed: '#3a3a3c',
  buttonEdge: '#1a1a1b',
  border: '#343436',
  slab: '#2f2f31',
  slabPressed: '#404043',
  avatar: '#48484c',
  deep: '#000000',

  ink: '#f5f5f7',
  onInk: '#000000',

  accent: Brand.gold500,
  accentPressed: '#f4b800',
  accentEdge: '#a67a00',
  onAccent: '#000000',

  maker: '#ff7a82',
  danger: '#ff7a82',
  dangerFill: Brand.red600,
  dangerPressed: Brand.red500,
  dangerEdge: '#740a18',
  dangerSurface: '#2b1215',
  dangerBorder: '#4f2226',

  success: '#30d158',
  successFill: '#15803d',
  successSurface: '#0d2414',
  successBorder: '#1c4427',

  caution: Brand.gold500,
  cautionText: Brand.gold400,
  cautionSurface: '#251d06',
  cautionBorder: '#4d3e0f',

  info: '#d1d1d6',

  stage: '#141415',
  stageLight: '#404044',
  stageCard: 'rgba(33,33,33,0.72)',
  disc: '#1c1c1d',
  discLight: '#48484c',
  plate: Brand.white,
  mark: '#f5f5f7',
  markDisc: '#333335',

  glass: 'rgba(30,30,31,0.7)',
  glassSolid: 'rgba(26,26,27,0.97)',
  glassRim: 'rgba(255,255,255,0.14)',
  glassShine: 'rgba(255,255,255,0.16)',
  glassEdge: 'rgba(255,255,255,0.12)',
  glassPressed: 'rgba(255,255,255,0.12)',
  veil: 'rgba(0,0,0,0.74)',
  veilSolid: 'rgba(0,0,0,0.97)',

  switchOn: '#30d158',
  switchOff: '#4a4a4d',

  mapGround: '#1c1c1e',
  mapShade: 'rgba(0,0,0,0.42)',

  scrim: 'rgba(0,0,0,0.62)',
  ripple: 'rgba(255,255,255,0.12)',
  shimmer: 'rgba(255,255,255,0.1)',
};

export const Palettes: Record<Scheme, Palette> = { light: day, dark: night };
