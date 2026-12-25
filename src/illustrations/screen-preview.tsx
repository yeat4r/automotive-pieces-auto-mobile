import { useMemo } from 'react';
import { SvgXml } from 'react-native-svg';

import { Brand, Palettes, type Palette, type Scheme } from '@/constants/theme';
import { useSvgId } from '@/hooks/use-svg-id';
import type { AppearanceChoice } from '@/store/appearance';

const W = 92;
const H = 150;

/** Accueil in miniature, in the colours it really has: the road, the car's card, the families, a part, the bar. */
function home(C: Palette, id: string) {
  const line = (x: number, y: number, w: number, h: number, fill: string, r = h / 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const night = C === Palettes.dark;
  const glass = night ? '#2a2a2c' : '#ffffff';
  const sky = night ? 'k' : 'h';
  return (
    `<rect width="${W}" height="${H}" fill="${C.background}"/><rect width="${W}" height="58" fill="url(#${id}${sky})"/><rect y="30" width="${W}" height="28" fill="url(#${id}${night ? 'l' : 'g'})" opacity="0.5"/>` +
    line(8, 9, 26, 5, Brand.gold500) +
    line(8, 18, 76, 13, glass, 4) +
    line(13, 23, 30, 3, C.text) +
    line(8, 36, 76, 11, glass, 4) +
    `<circle cx="77.5" cy="41.5" r="3.6" fill="${Brand.gold500}"/>` +
    line(13, 40, 34, 3, C.textMuted) +
    `<path d="M0 60a8 8 0 0 1 8-8h${W - 16}a8 8 0 0 1 8 8v10H0z" fill="${C.background}"/>` +
    line(8, 61, 34, 4, C.text) +
    [16, 36, 56, 76].map((x) => `<circle cx="${x}" cy="80" r="7.6" fill="${C.disc}" stroke="${C.border}" stroke-width="1"/><circle cx="${x}" cy="80" r="2.8" fill="${C.textFaint}"/>`).join('') +
    line(8, 95, 24, 4, C.text) +
    [8, 48].map((x) => `<rect x="${x}" y="104" width="36" height="38" rx="5" fill="${C.card}" stroke="${C.border}" stroke-width="1"/><rect x="${x + 3}" y="107" width="30" height="16" rx="3" fill="${C.surface}"/>${line(x + 4, 127, 16, 3, C.text)}<circle cx="${x + 30}" cy="135.5" r="3.6" fill="${Brand.gold500}"/>${line(x + 4, 134, 11, 3, C.textFaint)}`).join('')
  );
}

/** What the app looks like by day, by night, or as the phone decides — one cut across, as the phone's own settings draw it. */
export function ScreenPreview({ choice, width }: { choice: AppearanceChoice; width: number }) {
  const id = useSvgId('peek');
  const xml = useMemo(() => {
    const defs =
      `<defs><linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b7fb0"/><stop offset="0.5" stop-color="#1c3a70"/><stop offset="1" stop-color="${Brand.navy950}"/></linearGradient>` +
      `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${Brand.navy950}" stop-opacity="0"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0.5"/></linearGradient>` +
      `<linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0c0d"/><stop offset="0.55" stop-color="#1e1e20"/><stop offset="1" stop-color="#000000"/></linearGradient>` +
      `<linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.28"/></linearGradient>` +
      `<clipPath id="${id}r"><rect width="${W}" height="${H}" rx="13"/></clipPath><clipPath id="${id}n"><path d="M${W} 0V${H}H0Z"/></clipPath></defs>`;
    const draw = (s: Scheme) => home(Palettes[s], id);
    const body = choice === 'auto' ? `${draw('light')}<g clip-path="url(#${id}n)">${draw('dark')}</g>` : draw(choice);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${defs}<g clip-path="url(#${id}r)">${body}</g></svg>`;
  }, [choice, id]);
  return <SvgXml xml={xml} width={width} height={(width * H) / W} />;
}
