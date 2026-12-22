import type { Translate } from '@/i18n/translate';
import { isRTL, type Locale } from '@/i18n/locales';
import type { LiveOrder } from '@/lib/live-order';
import type { SavedVehicle } from '@/store/garage';

import { activeOrder, DELIVERED_IS_NEWS_MS } from './active-order';
import { careDials, mostPressing, type Dial, type VehicleCare } from './care';
import { estimateShort } from './estimate-text';
import { formatDate, ltr, rtlText } from './format';
import { DELIVERY_FLOW, PICKUP_FLOW, statusWord } from './order-status';

/**
 * What each home-screen widget says, worked out in one place for both
 * phones and for the preview in the app.
 *
 * The app's own rule holds hardest here, because nobody is looking when a
 * widget goes wrong: only what is known. An order's state is the last one
 * the shop gave, with the hour it was read; a date already past is not
 * repeated; an empty garage says so and offers the way in. And only what may
 * be read over a shoulder: a state, a date and a reference — never a name,
 * an address, a price or a part.
 *
 * Every field is a plain string, number, boolean or list. iOS keeps a
 * widget's content in a store that refuses null, so "nothing" is an empty
 * string.
 */
export type OrderFace = {
  title: string;
  /** False: no order to show; `status` is then the sentence saying so. */
  on: boolean;
  status: string;
  /** The date, or the day it was placed. */
  line: string;
  /** "à 17:33": when the shop was last asked. */
  seen: string;
  ref: string;
  step: number;
  steps: number;
  late: boolean;
  url: string;
  rtl: boolean;
};

export type DialFace = { kind: Dial['kind']; label: string; /** For three dials side by side, where the full name does not fit. */ short: string; value: string; unit: string; share: number; tone: Dial['tone'] };

export type CarFace = {
  title: string;
  name: string;
  engine: string;
  dials: DialFace[];
  /** The one to show when there is room for one. */
  first: number;
  /** Said instead of the dials when there are none. */
  note: string;
  url: string;
  rtl: boolean;
};

export type QuickFace = {
  search: string;
  searchUrl: string;
  actions: { icon: 'photo' | 'garage' | 'orders'; label: string; url: string }[];
  rtl: boolean;
};

export const SCHEME = 'automotivepiecesauto';
const link = (path: string) => `${SCHEME}://${path}`;

type OrderInput = {
  orders: { ref: string; placedAt: string }[];
  live: Record<string, LiveOrder>;
  t: Translate;
  locale: Locale;
  now?: Date;
};

/** Today in Tunisia (UTC+1 all year), as the shop writes a promised day. */
const tunisDay = (d: Date) => new Date(d.getTime() + 3_600_000).toISOString().slice(0, 10);

export function orderFace({ orders, live, t, locale, now = new Date() }: OrderInput): OrderFace {
  const rtl = isRTL(locale);
  const found = activeOrder(orders, live, now);
  if (!found) {
    return { title: t('widget.order'), on: false, status: t('widget.orderNone'), line: '', seen: '', ref: '', step: 0, steps: DELIVERY_FLOW.length, late: false, url: link('catalogue'), rtl };
  }
  const { ref, placedAt, live: o } = found;
  const flow = o.method === 'PICKUP' ? PICKUP_FLOW : DELIVERY_FLOW;
  const step = Math.max(0, flow.indexOf(o.method === 'PICKUP' && o.status === 'SHIPPED' ? 'PREPARED' : o.status));
  const done = o.status === 'DELIVERED';
  // A promised day already behind us is not repeated: the app says what happened to it.
  const promised = !done && !o.late && o.estimate && o.estimate.to >= tunisDay(now) ? o.estimate : null;
  const seen = new Date(o.seenAt);
  const line = done
    ? formatDate(o.since, locale)
    : o.late
      ? t('widget.late')
      : promised
        ? t('widget.arrives', { when: estimateShort(promised, locale) })
        : t('track.placedOn', { date: formatDate(placedAt, locale) });
  return {
    title: t('widget.order'),
    on: true,
    status: t(statusWord(o.status, o.method)),
    line: rtl ? rtlText(line) : line,
    seen: Number.isNaN(seen.getTime())
      ? ''
      : t('widget.seen', { time: `${String(seen.getHours()).padStart(2, '0')}:${String(seen.getMinutes()).padStart(2, '0')}` }),
    ref,
    step,
    steps: flow.length,
    late: o.late && !done,
    url: link(`suivi/${ref}`),
    rtl,
  };
}

/** 3700 → "3 700", with a space that never breaks a line. */
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

export function dialFace(d: Dial, t: Translate): DialFace {
  return {
    kind: d.kind,
    label: t(`dial.${d.kind}`),
    short: t(d.kind === 'inspection' ? 'dial.inspectionShort' : `dial.${d.kind}`),
    value: `${d.tone === 'late' ? '−' : ''}${grouped(d.amount)}`,
    unit: d.unit === 'km' ? t('dial.km') : t('dial.days', { n: d.amount }),
    share: d.share,
    tone: d.tone,
  };
}

export function carFace({ vehicle, care, t, locale, now = new Date() }: { vehicle: SavedVehicle | null; care?: VehicleCare; t: Translate; locale: Locale; now?: Date }): CarFace {
  const rtl = isRTL(locale);
  if (!vehicle) {
    return { title: t('widget.car'), name: '', engine: '', dials: [], first: 0, note: t('widget.carNone'), url: link('garage/ajouter'), rtl };
  }
  const dials = careDials(care, now);
  const first = mostPressing(dials);
  return {
    title: t('widget.car'),
    name: `${vehicle.makeName} ${vehicle.modelName}`,
    engine: ltr(vehicle.engineName),
    dials: dials.map((d) => dialFace(d, t)),
    first: first ? dials.indexOf(first) : 0,
    note: dials.length ? '' : t('widget.careNone'),
    url: link(`garage/vehicule/${vehicle.engineId}`),
    rtl,
  };
}

export function quickFace(t: Translate, locale: Locale): QuickFace {
  return {
    search: t('widget.search'),
    searchUrl: link('recherche'),
    actions: [
      { icon: 'photo', label: t('widget.photo'), url: link('demande-photo') },
      { icon: 'garage', label: t('widget.garage'), url: link('garage') },
      { icon: 'orders', label: t('widget.orders'), url: link('compte/commandes') },
    ],
    rtl: isRTL(locale),
  };
}

export type Entry<T> = { date: Date; props: T };

/**
 * The same face over the days ahead, so a widget the phone redraws with the
 * app closed still counts right: one entry now, one at each midnight that
 * changes something. iOS is handed the whole list; Android works its face
 * out afresh each time.
 */
export function overDays<T>(face: (now: Date) => T, now: Date, days: number, alsoAt: Date[] = []): Entry<T>[] {
  const midnights = Array.from({ length: days }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1, 0, 0, 1));
  const moments = [...midnights, ...alsoAt.filter((d) => d.getTime() > now.getTime())].sort((a, b) => a.getTime() - b.getTime());
  const out: Entry<T>[] = [{ date: now, props: face(now) }];
  for (const date of moments) {
    const props = face(date);
    if (JSON.stringify(props) !== JSON.stringify(out[out.length - 1].props)) out.push({ date, props });
  }
  return out;
}

/** The moments a delivered order stops being news. */
export const deliveredUntil = (live: Record<string, LiveOrder>) =>
  Object.values(live)
    .filter((o) => o.status === 'DELIVERED')
    .map((o) => new Date(Date.parse(o.since) + DELIVERED_IS_NEWS_MS))
    .filter((d) => !Number.isNaN(d.getTime()));
