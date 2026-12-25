/**
 * The road, by day and by night — the scene on Compte → Apparence and on the
 * welcome screen. One drawing in pieces, so each can move by itself: the sky,
 * the sun and the moon, the clouds, the land, the guard rail, the road, the
 * car, its wheels and its lights (components/road-scene puts them together).
 *
 * Drawn for this app, as text: no picture to download, no pixel to blur. The
 * land is Tunisian — a white village with its blue windows and its minaret,
 * date palms, soft hills behind. The car is nobody's: a navy saloon with no
 * badge on it.
 *
 * Every piece sits on one sheet, 390 wide and 430 tall, and is given with the
 * box it was drawn in, so its place on the sheet is its viewBox. `id` starts
 * the names of its gradients, which on the web are shared by the whole page.
 */
export const SHEET = { width: 390, height: 430 } as const;

export type Piece = { x: number; y: number; width: number; height: number; xml: string };

type Hour = 'day' | 'night';
const pick = <T,>(hour: Hour, day: T, night: T) => (hour === 'day' ? day : night);

const piece = (x: number, y: number, width: number, height: number, inside: string): Piece => ({
  x,
  y,
  width,
  height,
  xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" preserveAspectRatio="none">${inside}</svg>`,
});

/** [offset, colour, opacity] */
type Stops = [number, string, number?][];
const stops = (list: Stops) => list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
const down = (id: string, list: Stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops(list)}</linearGradient>`;
const round = (id: string, list: Stops, at = '') => `<radialGradient id="${id}" ${at}>${stops(list)}</radialGradient>`;

/** Numbers that look scattered and are the same every time. */
function scatter(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const STARS = (() => {
  const next = scatter(20261224);
  return Array.from({ length: 84 }, () => {
    const y = 8 + next() * 222;
    return { x: 6 + next() * 378, y, r: 0.5 + next() ** 3 * 0.8, o: (0.4 + next() * 0.6) * (1 - y / 320) };
  });
})();

/** The sky and the light at the horizon. The stars come apart, in two halves that breathe in turn, and so does the sunset between the two. */
export function sky(hour: Hour, id: string): Piece {
  return piece(
    0,
    0,
    390,
    330,
    `<defs>${down(`${id}a`, pick(hour, [[0, '#6fb1f2'], [0.5, '#b5d8f8'], [0.88, '#fbeed8']], [[0, '#040817'], [0.55, '#0b1738'], [0.88, '#27386f']]))}` +
      `${round(`${id}b`, pick(hour, [[0, '#fff1d2', 0.7], [1, '#fff1d2', 0]], [[0, '#ffb35c', 0.3], [1, '#ffb35c', 0]]))}</defs>` +
      `<rect width="390" height="330" fill="url(#${id}a)"/><ellipse cx="195" cy="296" rx="240" ry="104" fill="url(#${id}b)"/>`,
  );
}

/** The few seconds between: the day going out behind the hills. */
export function dusk(id: string): Piece {
  return piece(
    0,
    0,
    390,
    330,
    `<defs>${down(`${id}a`, [[0, '#2c3f7d', 0.7], [0.34, '#8a5f93', 0.62], [0.62, '#f08a5d', 0.82], [0.86, '#ffc46b', 0.95]])}</defs><rect width="390" height="330" fill="url(#${id}a)"/>`,
  );
}

export function stars(half: 0 | 1): Piece {
  const dots = STARS.filter((_, i) => i % 2 === half);
  return piece(0, 0, 390, 240, dots.map((s) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(2)}" fill="#e3ebff" opacity="${s.o.toFixed(2)}"/>`).join(''));
}

/** Where the sun and the moon hang, each in the middle of its own light. */
export const SUN = { x: 284, y: 104, reach: 104 } as const;
export const MOON = { x: 284, y: 104, reach: 92 } as const;

export function sun(id: string): Piece {
  const { x, y, reach } = SUN;
  return piece(
    x - reach,
    y - reach,
    reach * 2,
    reach * 2,
    `<defs>${round(`${id}h`, [[0, '#fff3cf', 0.85], [0.3, '#ffe7a6', 0.42], [0.62, '#ffe7a6', 0.12], [1, '#ffe7a6', 0]])}${round(`${id}d`, [[0, '#ffe27a'], [1, '#fbc000']], 'cx="0.38" cy="0.34" r="0.75"')}</defs>` +
      `<circle cx="${x}" cy="${y}" r="${reach}" fill="url(#${id}h)"/><circle cx="${x}" cy="${y}" r="29" fill="url(#${id}d)"/>`,
  );
}

export function moon(id: string): Piece {
  const { x, y, reach } = MOON;
  const craters = [[-8, -6, 4.4], [7, 5, 6], [4, -12, 2.4], [-6, 10, 2.9], [13, -6, 1.8]];
  return piece(
    x - reach,
    y - reach,
    reach * 2,
    reach * 2,
    `<defs>${round(`${id}h`, [[0, '#cfdcff', 0.42], [0.3, '#a9bff2', 0.16], [0.62, '#a9bff2', 0.05], [1, '#a9bff2', 0]])}${round(`${id}d`, [[0, '#ffffff'], [1, '#cfdaf4']], 'cx="0.38" cy="0.34" r="0.75"')}</defs>` +
      `<circle cx="${x}" cy="${y}" r="${reach}" fill="url(#${id}h)"/><circle cx="${x}" cy="${y}" r="24" fill="url(#${id}d)"/>` +
      craters.map(([a, b, r]) => `<circle cx="${x + a}" cy="${y + b}" r="${r}" fill="#b9c7e8" opacity="0.55"/>`).join(''),
  );
}

export function clouds(hour: Hour): [Piece, Piece] {
  const fill = pick(hour, '#ffffff', '#2b3f78');
  const o = pick(hour, 0.92, 0.34);
  return [
    piece(30, 94, 90, 44, `<path d="M44 134C38 134 34 130 34 125C34 120 38 116 43 116C44 109 50 104 57 104C61 104 65 106 67 109C70 102 77 98 84 98C93 98 100 104 102 112C109 112 114 117 114 123C114 129 109 134 103 134Z" fill="${fill}" opacity="${o}"/>`),
    piece(166, 54, 64, 32, `<path d="M178 82C174 82 171 79 171 76C171 72 174 70 177 70C178 65 182 62 187 62C189 62 192 63 193 65C195 61 200 58 205 58C211 58 216 62 217 68C222 68 225 71 225 75C225 79 222 82 218 82Z" fill="${fill}" opacity="${o * 0.7}"/>`),
  ];
}

const frond = (ex: number, ey: number, lift: number, w: number) => {
  const cx = 3 + ex * 0.5;
  const cy = -42 + ey * 0.5 - lift;
  return `M3 -42Q${cx} ${cy} ${3 + ex} ${-42 + ey}Q${cx} ${cy + w} 3 -42Z`;
};
const PALM = [[-27, 9, 16, 7], [-25, -3, 13, 7], [-17, -15, 8, 6], [-5, -21, 3, 6], [9, -20, 5, 6], [20, -13, 9, 6], [27, -1, 13, 7], [27, 12, 17, 7]].map(([a, b, c, d]) => frond(a, b, c, d)).join('');
const palm = (hour: Hour, x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-1.4 0C-2.4 -15 -0.6 -29 2 -42L4.2 -42C2.2 -29 0.8 -15 2 0Z" fill="${pick(hour, '#7a6650', '#0a1330')}"/><path d="${PALM}" fill="${pick(hour, '#2c6a55', '#0a1330')}"/>` +
  `<circle cx="1.6" cy="-39.4" r="2" fill="${pick(hour, '#c8892b', '#0a1330')}"/><circle cx="5" cy="-39" r="1.7" fill="${pick(hour, '#c8892b', '#0a1330')}"/></g>`;

const HOUSES = [[44, 262, 17, 18], [60, 255, 14, 25], [73, 264, 18, 16], [90, 259, 12, 21], [101, 267, 17, 13]];
const WINDOWS = [[48, 267], [55, 267], [65, 262], [65, 269], [78, 269], [84, 269], [94.6, 264], [106, 271], [111, 271]];

/** Mountains, hills, the village and the palms. */
export function land(hour: Hour, id: string): Piece {
  const wall = pick(hour, '#ffffff', '#2a3f79');
  const shade = pick(hour, '#d6e3f3', '#1e2f5f');
  const pane = pick(hour, '#3f78cf', '#ffd35c');
  return piece(
    0,
    186,
    390,
    144,
    `<defs>${down(`${id}f`, pick(hour, [[0, '#b4cae6'], [1, '#d3e2f3']], [[0, '#1b2b58'], [1, '#2c4280']]))}${down(`${id}m`, pick(hour, [[0, '#93b0d3'], [1, '#b3c9e2']], [[0, '#142249'], [1, '#1a2c5c']]))}${down(`${id}n`, pick(hour, [[0, '#88ae9c'], [1, '#6f9a8b']], [[0, '#0b1530'], [1, '#0e1a3b']]))}</defs>` +
      `<path d="M0 250C22 244 34 226 56 222C76 218 84 206 106 196C122 189 134 204 152 214C172 225 186 234 210 230C236 226 250 208 276 206C302 204 318 226 344 232C362 236 376 230 390 226V330H0Z" fill="url(#${id}f)"/>` +
      `<path d="M0 270C40 252 76 256 116 268C160 281 196 280 236 264C284 246 336 246 390 262V330H0Z" fill="url(#${id}m)"/>` +
      HOUSES.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x + w - 3.4}" y="${y}" width="3.4" height="${h}" fill="${shade}"/>`).join('') +
      `<path d="M60 255a7 7 0 0 1 14 0z" fill="${wall}"/><rect x="93" y="241" width="6.4" height="19" fill="${wall}"/><rect x="91.8" y="240.4" width="8.8" height="2.2" fill="${shade}"/><path d="M93.8 240.4L96.2 233L98.6 240.4Z" fill="${pick(hour, '#3f78cf', '#3d5aa6')}"/>` +
      WINDOWS.map(([x, y]) => `<path d="M${x} ${y + 4.6}V${y + 1.6}a1.5 1.5 0 0 1 3 0V${y + 4.6}Z" fill="${pane}"/>`).join('') +
      `<path d="M0 286C48 272 104 276 158 286C214 296 270 294 318 284C346 278 370 280 390 284V330H0Z" fill="url(#${id}n)"/>` +
      palm(hour, 338, 304, 1.02) +
      palm(hour, 362, 306, 0.76),
  );
}

/** How often each strip repeats: sliding it by this much brings it back to where it was. */
export const RAIL_STEP = 44;
export const DASH_STEP = 66;

export function rail(hour: Hour): Piece {
  const width = 390 + RAIL_STEP;
  const posts = Array.from({ length: Math.ceil(width / RAIL_STEP) + 1 }, (_, i) => `<rect x="${6 + i * RAIL_STEP}" y="303" width="3.2" height="15" fill="${pick(hour, '#c3cfe1', '#24366a')}"/>`).join('');
  return piece(0, 300, width, 18, `${posts}<rect x="0" y="301" width="${width}" height="6" fill="${pick(hour, '#f3f7fc', '#334a8c')}"/><rect x="0" y="304.6" width="${width}" height="1.2" fill="${pick(hour, '#c3cfe1', '#1d2e5e')}"/>`);
}

export function road(hour: Hour, id: string): Piece {
  return piece(
    0,
    316,
    390,
    114,
    `<defs>${down(`${id}r`, pick(hour, [[0, '#8492ab'], [1, '#67758f']], [[0, '#111b3a'], [1, '#080e22']]))}</defs><rect x="0" y="316" width="390" height="114" fill="url(#${id}r)"/><rect x="0" y="316" width="390" height="1.4" fill="${pick(hour, '#eef3fa', '#3a5296')}"/>`,
  );
}

export function dashes(hour: Hour): Piece {
  const width = 390 + DASH_STEP;
  return piece(0, 376, width, 5, Array.from({ length: Math.ceil(width / DASH_STEP) }, (_, i) => `<rect x="${12 + i * DASH_STEP}" y="376.6" width="34" height="3.4" rx="1.7" fill="${pick(hour, '#ffffff', '#8ea3d2')}" opacity="${pick(hour, 0.95, 0.6)}"/>`).join(''));
}

/** The car stands here on the sheet, drawn this many times its own size. */
export const CAR = { x: 18, y: 293, scale: 1.14 } as const;
const onSheet = (x: number, y: number) => ({ x: CAR.x + x * CAR.scale, y: CAR.y + y * CAR.scale });
/** Its lamp and its tail light, on the sheet. */
export const LAMP = onSheet(229, 41.5);
const TAIL = onSheet(8, 39);

const inCar = (x: number, y: number, width: number, height: number, inside: string): Piece => {
  const at = onSheet(x, y);
  return { x: at.x, y: at.y, width: width * CAR.scale, height: height * CAR.scale, xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}">${inside}</svg>` };
};

export function car(hour: Hour, id: string): Piece {
  const top = pick(hour, '#2c5199', '#1f387a');
  const low = pick(hour, '#0d2150', '#080f27');
  const line = pick(hour, '#5d83c8', '#6f90dc');
  const dark = pick(hour, '#0a1734', '#04081a');
  return inCar(
    0,
    0,
    244,
    76,
    `<defs>${down(`${id}b`, [[0, top], [0.52, pick(hour, '#173568', '#11224e')], [1, low]])}<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1">${stops(pick(hour, [[0, '#f3f9ff'], [0.5, '#bcd5f2'], [1, '#8fb3df']], [[0, '#3d5da8'], [0.5, '#1b2f63'], [1, '#122047']]))}</linearGradient></defs>` +
      // The shade on the road, and what shows inside the arches.
      `<ellipse cx="121" cy="70" rx="116" ry="4" fill="#030814" opacity="${pick(hour, 0.34, 0.7)}"/><path d="M30 34H214V40H222V57H26V40H30Z" fill="${dark}"/>` +
      `<path d="M12.6 51.4C9 50 8 44 9.6 38.4C10.8 34 15.6 31.6 28 29.8C44 27.4 59 13.8 83 9.8C101 6.8 122 6.8 137.6 10.4C153 14 166 21.4 177 26.8C196 28 215.6 31.2 227 37.2C232 39.8 233.2 45.4 232 50.2C231.2 53.4 228.8 55.2 224.4 55.2L211.6 55.2A19 19 0 0 0 173.6 55.2L71.8 55.2A19 19 0 0 0 33.8 55.2L20 55.2C16.2 55.2 13.8 53.8 12.6 51.4Z" fill="url(#${id}b)"/>` +
      // Light along the shoulder, the sill and the roof.
      `<path d="M12 37.4C40 31.6 96 31.4 150 32.2C182 32.7 208 34.6 226 39.4" fill="none" stroke="${line}" stroke-width="1.2" stroke-linecap="round"/><path d="M78 51H167" stroke="${line}" stroke-width="1" opacity="0.5" stroke-linecap="round"/>` +
      `<path d="M56 21.6C66 14.6 78 11 92 9.4C108 7.6 124 8 137 11.2C147 13.6 156 17.6 164 21.6" fill="none" stroke="${pick(hour, '#8fb0e6', '#8ba7ea')}" stroke-width="1" opacity="0.8" stroke-linecap="round"/>` +
      `<path d="M56.6 28.4C67 19.8 77.4 15.2 91 13.6C96.6 13 102 12.8 107.6 12.8L109.4 28.4Z" fill="url(#${id}g)"/><path d="M112 12.8C124 12.8 134 14.2 142 17.4C150.6 20.8 158.4 24.8 163.8 28.4H114.2Z" fill="url(#${id}g)"/>` +
      `<path d="M149.4 27.6C149.2 24.4 152 22.6 155.6 22.8C158.4 23 159.6 24.4 159.4 27.6Z" fill="${top}"/>` +
      `<path d="M111.2 29.8C112.6 38 112.6 46 110.8 51" fill="none" stroke="${low}" stroke-width="1"/><path d="M66 31C64 34 63.6 35.4 63.8 36.6M165.4 30C168 33 169 35 169.2 36.6" fill="none" stroke="${low}" stroke-width="0.9" opacity="0.8"/>` +
      `<rect x="95" y="34.4" width="10" height="1.8" rx="0.9" fill="${line}"/><rect x="144" y="34.4" width="10" height="1.8" rx="0.9" fill="${line}"/>` +
      `<path d="M219.6 47.6L232.4 46.4C232.4 48 232.2 49.4 231.8 50.6L221.8 51.4Z" fill="${dark}"/>` +
      `<path d="M211.6 36.6C218.6 37 225 38.4 229.4 41.2C230.4 42.6 229.8 43.8 228.2 43.6C222 43 216 41.6 211.4 39.4Z" fill="${pick(hour, '#eaf2fc', '#9fb3dc')}"/>` +
      `<path d="M9.8 38.2C14 35.8 19.4 34.8 24.6 34.6L23.8 38.4C18.6 39 13.8 40 9.4 41.6Z" fill="${pick(hour, '#d3122c', '#a81c30')}"/>`,
  );
}

/** One wheel, turning about its own middle. The rear one stands at 52.8, the front one at 192.6. */
export function wheel(hour: Hour, at: 'rear' | 'front'): Piece {
  const x = at === 'rear' ? 52.8 : 192.6;
  const rim = pick(hour, '#e8eef8', '#6d86bd');
  const tyre = pick(hour, '#172036', '#03060f');
  const spokes = Array.from({ length: 5 }, (_, k) => {
    const a = ((90 + 72 * k) * Math.PI) / 180;
    const p = (r: number, t: number) => `${(x + r * Math.cos(t)).toFixed(2)} ${(55 + r * Math.sin(t)).toFixed(2)}`;
    return `<path d="M${p(3, a - 0.6)}L${p(9.8, a - 0.17)}L${p(9.8, a + 0.17)}L${p(3, a + 0.6)}Z" fill="${rim}"/>`;
  }).join('');
  return inCar(
    x - 15,
    40,
    30,
    30,
    `<circle cx="${x}" cy="55" r="14.8" fill="${tyre}"/><circle cx="${x}" cy="55" r="10.6" fill="${pick(hour, '#93a6c8', '#2a3a66')}"/>${spokes}` +
      `<circle cx="${x}" cy="55" r="10.4" fill="none" stroke="${rim}" stroke-width="1.3"/><circle cx="${x}" cy="55" r="3" fill="${rim}"/><circle cx="${x}" cy="55" r="1.3" fill="${tyre}"/>`,
  );
}

/** The beam on the road ahead: several cones, one inside the other, so its edge is soft. */
export function beam(id: string): Piece {
  const { x, y } = LAMP;
  const cones = [[28, 0.34], [23, 0.38], [18, 0.42], [13, 0.5], [8, 0.62]].map(
    ([s, o]) => `<path d="M${x} ${y - 1.6}L${x + 170} ${y - s * 1.15}V${y + s * 2}L${x} ${y + 2.4}Z" fill="url(#${id}c)" opacity="${o}"/>`,
  );
  return piece(
    x - 40,
    y - 44,
    210,
    110,
    `<defs>${round(`${id}c`, [[0, '#fff3c9', 0.6], [0.35, '#ffe08a', 0.26], [1, '#ffd23d', 0]], `gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="190"`)}${round(`${id}p`, [[0, '#fff8e0', 0.6], [0.4, '#ffe9a8', 0.26], [1, '#ffd23d', 0]])}</defs>` +
      `${cones.join('')}<ellipse cx="${x + 66}" cy="${CAR.y + 70 * CAR.scale}" rx="96" ry="9" fill="url(#${id}p)"/>`,
  );
}

/** What is lit on the car itself: the lamp with its flare, and the red at the back. */
export function lights(id: string): Piece {
  const { x, y } = LAMP;
  const k = CAR.scale;
  return piece(
    -14,
    y - 34,
    330,
    68,
    `<defs>${round(`${id}l`, [[0, '#fff8e0', 0.95], [0.25, '#ffe9a8', 0.5], [1, '#ffd23d', 0]])}${round(`${id}t`, [[0, '#ff4258', 0.42], [1, '#ff4258', 0]])}</defs>` +
      `<g transform="translate(${CAR.x} ${CAR.y}) scale(${k})"><path d="M211.6 36.6C218.6 37 225 38.4 229.4 41.2C230.4 42.6 229.8 43.8 228.2 43.6C222 43 216 41.6 211.4 39.4Z" fill="#fff6d8"/><path d="M9.8 38.2C14 35.8 19.4 34.8 24.6 34.6L23.8 38.4C18.6 39 13.8 40 9.4 41.6Z" fill="#ff4258"/></g>` +
      `<circle cx="${x - 6}" cy="${y}" r="24" fill="url(#${id}l)"/><ellipse cx="${TAIL.x}" cy="${TAIL.y}" rx="24" ry="14" fill="url(#${id}t)"/>`,
  );
}
