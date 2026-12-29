'use no memo';

import { FlexWidget, OverlapWidget, SvgWidget, TextWidget, type HexColor } from 'react-native-android-widget';

import { Brand, familyFor, type FontRole } from '@/constants/theme';
import { dialSvg, roadSvg, type Ground } from '@/lib/dashboard-art';
import type { BoardFace, CarFace, DialFace, OrderFace, QuickFace } from '@/lib/widget-faces';

/**
 * The widgets as Android draws them (react-native-android-widget), and as
 * the app shows them in Compte → Widgets on every phone: the preview walks
 * these same elements (components/ui/widget-preview), so what the screen
 * promises is what lands on the home screen.
 *
 * A card of the app, on the home screen: white with black words by day,
 * graphite on a phone in its dark mode, gold for what is moving.
 *
 * These are descriptions, not components: no hooks, no state, only this
 * library's own tags — and no React Compiler, which would add some.
 *
 * Type does not follow the phone's text size here. A widget is a fixed
 * square, and a larger face would push the road or a dial out of it; the app
 * behind the tap does follow it.
 */
const CARD = { light: '#ffffff', dark: '#212121' } as const;
const INK = { light: '#0a0a0b', dark: '#f5f5f7' } as const;
const SOFT = { light: '#636366', dark: '#aeaeb2' } as const;
const LATE = { light: '#c50e26', dark: '#ff7a82' } as const;
/** Gold as a word: on white it is 2:1, so there it is the amber the app writes with. */
const SOON = { light: '#8a6100', dark: '#ffd23d' } as const;
const TILE = { light: '#f3f3f5', dark: '#2f2f31' } as const;
/** On a tile, a step away from it: white by day, lighter by night. */
const LEAF = { light: '#ffffff', dark: '#3a3a3c' } as const;
const PAD = 16;

/** Under this width there is room for one thing. */
export const COMPACT = 230;

type Size = { width: number; height: number };

const open = (uri: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri } }) as const;
/** Android lays a row out from the left whatever the language: Arabic rows are turned here. */
const inOrder = <T,>(rtl: boolean, items: T[]) => (rtl ? [...items].reverse() : items);

function Words({ text, size, role = 'bodyMedium', color, rtl, lines = 1, align, wide = false }: { text: string; size: number; role?: FontRole; color: HexColor; rtl: boolean; lines?: number; align?: 'center' | 'left' | 'right'; wide?: boolean }) {
  return (
    <TextWidget
      text={text}
      maxLines={lines}
      truncate="END"
      allowFontScaling={false}
      style={{ fontSize: size, fontFamily: familyFor(role, rtl), color, textAlign: align ?? (rtl ? 'right' : 'left'), ...(wide ? { width: 'match_parent' as const } : {}) }}
    />
  );
}

/** The kicker at the top of a card and what stands across from it. */
function Head({ title, aside, ground, rtl }: { title: string; aside?: string; ground: Ground; rtl: boolean }) {
  const words = inOrder(rtl, [
    <Words key="t" text={title} size={12} role="bodySemi" color={SOFT[ground]} rtl={rtl} />,
    <FlexWidget key="s" style={{ flex: 1 }} />,
    ...(aside ? [<Words key="a" text={aside} size={11} color={SOFT[ground]} rtl={rtl} />] : []),
  ]);
  return <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>{words}</FlexWidget>;
}

/** The day it arrives, as a page of a calendar: what one looks at the widget for. */
function LeafPart({ face, ground, rtl, tile }: { face: OrderFace; ground: Ground; rtl: boolean; tile: HexColor }) {
  const day = face.leafDay.replace(/[\u2066-\u2069]/g, '');
  return (
    <FlexWidget style={{ width: day.length > 2 ? 78 : 60, height: 68, borderRadius: 16, backgroundColor: tile, alignItems: 'center', justifyContent: 'center' }}>
      {face.leafTop ? <Words text={face.leafTop} size={11} role="bodySemi" color={SOFT[ground]} align="center" rtl={rtl} /> : null}
      <Words text={face.leafDay} size={day.length > 2 ? 19 : 22} role="headingStrong" color={INK[ground]} align="center" rtl={rtl} />
      <Words text={face.leafFoot} size={11} role="bodySemi" color={SOFT[ground]} align="center" rtl={rtl} />
    </FlexWidget>
  );
}

/** The state and its line, the day across from them. */
function StatePart({ face, size, ground, rtl, tile, leaf }: { face: OrderFace; size: number; ground: Ground; rtl: boolean; tile: HexColor; leaf: boolean }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
      {inOrder(rtl, [
        <FlexWidget key="w" style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
          <Words text={face.status} size={size} role="headingStrong" color={INK[ground]} rtl={rtl} />
          {face.line ? <Words text={face.line} size={13} role="bodySemi" color={face.late ? LATE[ground] : SOFT[ground]} rtl={rtl} /> : null}
        </FlexWidget>,
        ...(leaf && face.leafDay ? [<LeafPart key="l" face={face} ground={ground} rtl={rtl} tile={tile} />] : []),
      ])}
    </FlexWidget>
  );
}

export function OrderWidget({ face, width, height, ground = 'light' }: { face: OrderFace; ground?: Ground } & Size) {
  const { rtl } = face;
  const compact = width < COMPACT;
  const road = Math.max(80, Math.round(width - PAD * 2));
  return (
    <FlexWidget
      {...open(face.url)}
      accessibilityLabel={[face.title, face.status, face.line].filter(Boolean).join(', ')}
      style={{ width: 'match_parent', height: 'match_parent', borderRadius: 24, padding: PAD, justifyContent: 'space-between', alignItems: rtl ? 'flex-end' : 'flex-start', backgroundColor: CARD[ground] }}
    >
      <Head title={face.title} aside={compact ? '' : face.ref} ground={ground} rtl={rtl} />
      {face.on && !compact ? <StatePart face={face} size={26} ground={ground} rtl={rtl} tile={TILE[ground]} leaf={height > 140} /> : (
      <FlexWidget style={{ width: 'match_parent', alignItems: rtl ? 'flex-end' : 'flex-start' }}>
        <Words text={face.status} size={face.on ? 21 : 17} role="headingStrong" color={INK[ground]} lines={face.on ? 1 : 2} rtl={rtl} />
        {face.line && (!compact || height > 130) ? <Words text={face.line} size={13} role="bodySemi" color={face.late ? LATE[ground] : SOFT[ground]} lines={compact ? 2 : 1} rtl={rtl} /> : null}
      </FlexWidget>
      )}
      <SvgWidget svg={roadSvg({ width: road, step: face.step, steps: face.steps, ground, rtl, truck: face.on })} style={{ width: road, height: 32 }} />
    </FlexWidget>
  );
}

/** One dial, its figure in the middle. */
function DialPart({ dial, size, ground, rtl }: { dial: DialFace; size: number; ground: Ground; rtl: boolean }) {
  const ink = dial.tone === 'late' ? LATE[ground] : INK[ground];
  return (
    <OverlapWidget style={{ width: size, height: size }}>
      <SvgWidget svg={dialSvg({ size, share: dial.share, tone: dial.tone, ground })} style={{ width: size, height: size }} />
      <FlexWidget style={{ width: 'match_parent', height: 'match_parent', alignItems: 'center', justifyContent: 'center' }}>
        <Words text={dial.value} size={Math.round(size * (dial.value.length > 4 ? 0.2 : 0.27))} role="headingStrong" color={ink} align="center" rtl={rtl} />
        <Words text={dial.unit} size={Math.max(9, Math.round(size * 0.11))} color={SOFT[ground]} align="center" rtl={rtl} />
      </FlexWidget>
    </OverlapWidget>
  );
}

const toned = (d: DialFace, ground: Ground, calm: HexColor) => (d.tone === 'late' ? LATE[ground] : d.tone === 'soon' ? SOON[ground] : calm);

/** The dials side by side, each with its name and, where there is room, what it counts to. */
function DialsPart({ dials, width, height, ground, rtl, until }: { dials: DialFace[]; width: number; height: number; ground: Ground; rtl: boolean; until: boolean }) {
  const column = Math.floor(width / 3);
  const size = Math.max(52, Math.round(Math.min(column - 14, height - (until ? 34 : 18), 96)));
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'center' }}>
      {inOrder(
        rtl,
        dials.map((d) => (
          <FlexWidget key={d.kind} style={{ width: column, alignItems: 'center' }}>
            <DialPart dial={d} size={size} ground={ground} rtl={rtl} />
            <Words text={d.short} size={11} role="bodySemi" color={toned(d, ground, until ? INK[ground] : SOFT[ground])} align="center" rtl={rtl} />
            {until && d.until ? <Words text={d.until} size={11} color={SOFT[ground]} align="center" rtl={rtl} /> : null}
          </FlexWidget>
        )),
      )}
    </FlexWidget>
  );
}

export function CarWidget({ face, width, height, ground = 'light' }: { face: CarFace; ground?: Ground } & Size) {
  const { rtl, dials } = face;
  const compact = width < COMPACT;
  const root = {
    ...open(face.url),
    style: { width: 'match_parent', height: 'match_parent', borderRadius: 24, padding: PAD, justifyContent: 'space-between', backgroundColor: CARD[ground] } as const,
    accessibilityLabel: [face.name || face.title, ...dials.map((d) => `${d.label} ${d.value} ${d.unit}`), face.note].filter(Boolean).join(', '),
  };

  if (!dials.length) {
    return (
      <FlexWidget {...root} style={{ ...root.style, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
        <Head title={face.title} ground={ground} rtl={rtl} />
        <Words text={face.name || face.note} size={compact ? 17 : 21} role="headingStrong" color={INK[ground]} lines={2} rtl={rtl} />
        <Words text={face.name ? face.note : ' '} size={12} color={SOFT[ground]} lines={2} rtl={rtl} />
      </FlexWidget>
    );
  }

  if (compact) {
    const dial = dials[face.first];
    const size = Math.max(64, Math.round(Math.min(width - PAD * 2, height - PAD * 2 - 44)));
    return (
      <FlexWidget {...root} style={{ ...root.style, alignItems: 'center' }}>
        <Words text={face.name} size={12} role="bodySemi" color={SOFT[ground]} align="center" rtl={rtl} />
        <DialPart dial={dial} size={size} ground={ground} rtl={rtl} />
        <Words text={dial.short} size={13} role="bodySemi" color={toned(dial, ground, INK[ground])} align="center" rtl={rtl} />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget {...root} style={{ ...root.style, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
      <Head title={face.name} aside={face.reading || face.engine} ground={ground} rtl={rtl} />
      <DialsPart dials={dials} width={width - PAD * 2} height={height - PAD * 2 - 24} ground={ground} rtl={rtl} until={height > 175} />
    </FlexWidget>
  );
}

const glyph = (inner: string, ink: string, size = 24) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
/** Feather's own shapes, the app's icon set. */
const SHAPES = {
  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21 L16.65 16.65"/>',
  photo: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  fits: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/>',
  garage: '<path d="M3 13l2-5.5A2.5 2.5 0 0 1 7.4 6h9.2A2.5 2.5 0 0 1 19 7.5L21 13v5H3z"/><path d="M3 13h18"/><path d="M6 18v2"/><path d="M18 18v2"/><path d="M6.5 15.5h.01"/><path d="M17.5 15.5h.01"/>',
  orders: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12L20.7 7"/><path d="M12 22V12"/>',
};

const doorsFor = (face: QuickFace, width: number) => (face.actions.length > 3 && width < 320 ? face.actions.filter((a) => a.icon !== 'garage') : face.actions);

function DoorsPart({ doors, height, ground, rtl }: { doors: QuickFace['actions']; height: number; ground: Ground; rtl: boolean }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', flexGap: 8 }}>
      {inOrder(
        rtl,
        doors.map((a) => (
          <FlexWidget key={a.icon} {...open(a.url)} accessibilityLabel={a.label} style={{ flex: 1, height, borderRadius: 16, backgroundColor: TILE[ground], alignItems: 'center', justifyContent: 'center' }}>
            <SvgWidget svg={glyph(SHAPES[a.icon], INK[ground])} style={{ width: 21, height: 21 }} />
            <Words text={a.label} size={doors.length > 3 ? 10 : 11} role="bodySemi" color={INK[ground]} align="center" rtl={rtl} />
          </FlexWidget>
        )),
      )}
    </FlexWidget>
  );
}

/** The search as a pill: a door, not a field. */
function SearchPart({ face, ground, height }: { face: QuickFace; ground: Ground; height: number | null }) {
  const { rtl } = face;
  return (
    <FlexWidget
      {...open(face.searchUrl)}
      accessibilityLabel={face.search}
      style={{ ...(height ? { width: 'match_parent' as const, height } : { flex: 1, height: 'match_parent' as const }), flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, borderRadius: 24, backgroundColor: TILE[ground] }}
    >
      {inOrder(rtl, [
        <FlexWidget key="i" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' }}>
          <SvgWidget svg={glyph(SHAPES.search, INK.light)} style={{ width: 18, height: 18 }} />
        </FlexWidget>,
        <FlexWidget key="w" style={{ flex: 1, paddingHorizontal: 10, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
          <Words text={face.search} size={14} role="bodySemi" color={INK[ground]} rtl={rtl} />
        </FlexWidget>,
      ])}
    </FlexWidget>
  );
}

export function QuickWidget({ face, width, height, ground = 'light' }: { face: QuickFace; ground?: Ground } & Size) {
  const { rtl } = face;
  // Half a row wide: one door, the search, as on an iPhone.
  if (width < COMPACT && height >= 118) {
    return (
      <FlexWidget
        {...open(face.searchUrl)}
        accessibilityLabel={face.search}
        style={{ width: 'match_parent', height: 'match_parent', borderRadius: 24, padding: PAD, justifyContent: 'space-between', alignItems: rtl ? 'flex-end' : 'flex-start', backgroundColor: CARD[ground] }}
      >
        <FlexWidget style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' }}>
          <SvgWidget svg={glyph(SHAPES.search, INK.light)} style={{ width: 21, height: 21 }} />
        </FlexWidget>
        <Words text={face.search} size={17} role="headingStrong" color={INK[ground]} lines={3} rtl={rtl} />
      </FlexWidget>
    );
  }
  // One row high: the search and nothing under it.
  const tall = height >= 118;
  // Four doors want the room for their words; narrower, the garage gives way.
  const doors = doorsFor(face, width);
  return (
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', borderRadius: 24, padding: tall ? PAD - 2 : 8, justifyContent: 'space-between', backgroundColor: CARD[ground] }}>
      <SearchPart face={face} ground={ground} height={tall ? 48 : null} />
      {tall ? <DoorsPart doors={doors} height={64} ground={ground} rtl={rtl} /> : null}
    </FlexWidget>
  );
}

/**
 * The dashboard: the car's dials, the order on its road while there is one
 * (the search when there is none), and the doors into the app. Each part
 * opens its own page.
 */
export function BoardWidget({ face, width, height, ground = 'light' }: { face: BoardFace; ground?: Ground } & Size) {
  const { order, car, quick } = face;
  const { rtl } = car;
  const inner = width - PAD * 2;
  const road = Math.max(80, Math.round(inner - 28));
  const doors = 60;
  const middle = order.on ? 128 : 48;
  // What is left for the car, under its name.
  const room = height - PAD * 2 - doors - middle - 12 * 2 - 24;
  return (
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', borderRadius: 24, padding: PAD, justifyContent: 'space-between', alignItems: rtl ? 'flex-end' : 'flex-start', backgroundColor: CARD[ground] }}>
      <FlexWidget
        {...open(car.url)}
        accessibilityLabel={[car.name || car.title, ...car.dials.map((d) => `${d.label} ${d.value} ${d.unit}`), car.note].filter(Boolean).join(', ')}
        style={{ width: 'match_parent', flexGap: 8, alignItems: rtl ? 'flex-end' : 'flex-start' }}
      >
        <Head title={car.name || car.title} aside={car.reading || car.engine} ground={ground} rtl={rtl} />
        {car.dials.length ? (
          <DialsPart dials={car.dials} width={inner} height={room} ground={ground} rtl={rtl} until={room > 86} />
        ) : (
          <Words text={car.note} size={19} role="headingStrong" color={INK[ground]} lines={2} rtl={rtl} />
        )}
      </FlexWidget>
      {order.on ? (
        <FlexWidget
          {...open(order.url)}
          accessibilityLabel={[order.title, order.status, order.line].filter(Boolean).join(', ')}
          style={{ width: 'match_parent', height: middle, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'space-between', backgroundColor: TILE[ground] }}
        >
          <StatePart face={order} size={20} ground={ground} rtl={rtl} tile={LEAF[ground]} leaf />
          <SvgWidget svg={roadSvg({ width: road, step: order.step, steps: order.steps, ground, rtl })} style={{ width: road, height: 32 }} />
        </FlexWidget>
      ) : (
        <SearchPart face={quick} ground={ground} height={middle} />
      )}
      <DoorsPart doors={doorsFor(quick, width)} height={doors} ground={ground} rtl={rtl} />
    </FlexWidget>
  );
}
