/**
 * The two drawings the app and its home-screen widgets share: a dial (the
 * car's upkeep) and a road (an order on its way). One dashboard, wherever it
 * is looked at.
 *
 * As plain numbers and SVG text, with no React Native in them: Android draws
 * a widget from an SVG string while the app is closed, and the app draws the
 * same string on its own screens, so the two cannot drift apart. iOS builds
 * its widgets from SwiftUI shapes and follows the same proportions
 * (src/widgets/ios).
 */
import type { Dial } from './care';

/** The dial opens at the bottom, like a car's: 270° of arc from lower left to lower right. */
export const SWEEP = 270;
const START = 135;

const rad = (deg: number) => (deg * Math.PI) / 180;
const n = (v: number) => Number(v.toFixed(2));

/** The arc from 0 to `share` of the dial, on a circle of radius `r` centred at `c`. */
export function dialArc(c: number, r: number, share: number): string {
  const sweep = SWEEP * Math.min(1, Math.max(0, share));
  const a = rad(START);
  const b = rad(START + sweep);
  return `M ${n(c + r * Math.cos(a))} ${n(c + r * Math.sin(a))} A ${n(r)} ${n(r)} 0 ${sweep > 180 ? 1 : 0} 1 ${n(c + r * Math.cos(b))} ${n(c + r * Math.sin(b))}`;
}

/** The length of the whole arc, for a stroke that fills as it is drawn. */
export const dialLength = (r: number) => (2 * Math.PI * r * SWEEP) / 360;

/** What it lies on: a white card by day, a graphite one by night. */
export type Ground = 'light' | 'dark';

const TRACK: Record<Ground, { rest: string; late: string; tick: string; dash: string }> = {
  light: { rest: '#e6e6ea', late: '#f8d7dc', tick: '#c4c4ca', dash: '#aeaeb4' },
  dark: { rest: '#3a3a3c', late: '#4f2226', tick: '#636366', dash: '#8e8e93' },
};

/** What fills a dial: gold for what is coming, black for what is far (white by night); an overdue dial is empty and its track says so. */
export function dialColours(tone: Dial['tone'], ground: Ground) {
  return {
    track: tone === 'late' ? TRACK[ground].late : TRACK[ground].rest,
    fill: tone === 'soon' ? '#fbc000' : ground === 'light' ? '#1c1c1e' : '#ffffff',
    tick: TRACK[ground].tick,
  };
}

/** A dial, its middle left free for the number. */
export function dialSvg({ size, share, tone, ground }: { size: number; share: number; tone: Dial['tone']; ground: Ground }): string {
  const w = size * 0.1;
  const r = size / 2 - w / 2 - size * 0.02;
  const c = size / 2;
  const { track, fill } = dialColours(tone, ground);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<path d="${dialArc(c, r, 1)}" fill="none" stroke="${track}" stroke-width="${n(w)}" stroke-linecap="round"/>` +
    (share > 0 ? `<path d="${dialArc(c, r, Math.max(share, 0.02))}" fill="none" stroke="${fill}" stroke-width="${n(w)}" stroke-linecap="round"/>` : '') +
    `</svg>`
  );
}

/** Feather's truck, 24×24 — the icon the app already uses for a delivery. */
const TRUCK = 'M1 3h15v13H1z M16 8h4l3 3v5h-7z';

/** Where along the road the truck stands: 0 at the first step, 1 at the last. */
export const roadShare = (step: number, steps: number) => (steps > 1 ? Math.min(1, Math.max(0, step / (steps - 1))) : 0);

/**
 * The road an order travels: travelled part in gold, the rest a road
 * with its dashes, a mark at each step, the truck where the order is.
 * `truck: false` leaves it out, for a screen that drives its own along it.
 */
export function roadSvg({ width, step, steps, ground, rtl = false, truck = true }: { width: number; step: number; steps: number; ground: Ground; rtl?: boolean; truck?: boolean }): string {
  const h = 32;
  const puck = 15;
  const y = h / 2;
  const lane = 8;
  const from = puck;
  const to = width - puck;
  const at = from + (to - from) * roadShare(step, steps);
  const { rest, dash } = TRACK[ground];
  const stops = Array.from({ length: steps }, (_, i) => from + (to - from) * roadShare(i, steps));
  const ink = '#081633';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}">` +
    `<g${rtl ? ` transform="translate(${width} 0) scale(-1 1)"` : ''}>` +
    `<path d="M ${lane / 2} ${y} H ${width - lane / 2}" stroke="${rest}" stroke-width="${lane}" stroke-linecap="round"/>` +
    (at < to ? `<path d="M ${n(at + puck)} ${y} H ${width - lane}" stroke="${dash}" stroke-width="1.4" stroke-dasharray="5 5"/>` : '') +
    (at > from ? `<path d="M ${lane / 2} ${y} H ${n(at)}" stroke="#fbc000" stroke-width="${lane}" stroke-linecap="round"/>` : '') +
    stops
      .map((x, i) => (i === step ? '' : `<circle cx="${n(x)}" cy="${y}" r="2.4" fill="${i < step ? ink : dash}"/>`))
      .join('') +
    (truck
      ? `<circle cx="${n(at)}" cy="${y}" r="${puck}" fill="#fbc000"/>` +
        `<g transform="translate(${n(at - 8.4)} ${n(y - 8)}) scale(0.7)" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="${TRUCK}"/><circle cx="5.5" cy="18.5" r="2.5" fill="#fbc000"/><circle cx="18.5" cy="18.5" r="2.5" fill="#fbc000"/></g>`
      : '') +
    `</g></svg>`
  );
}
