import type { Product } from './catalogue';
import { get, send } from './client';
import { categoryName } from '@/i18n/data-locale';

export type CompatibleVehicle = {
  make: string;
  model: string;
  engine: string;
  engineId: string;
  fuel: string | null;
  powerHp: number | null;
  engineCode: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  /** Inferred by the import from a sibling engine, not stated by a supplier. */
  derived: boolean;
};

export type ProductDetail = Product & {
  description: string;
  gallery: string[];
  category: { name: string; slug: string };
  family: { name: string; slug: string };
  axle: 'AVANT' | 'ARRIERE' | null;
  side: 'GAUCHE' | 'DROITE' | null;
  /** The shop's own rows, labels in the shop's own words. */
  specs: { label: string; value: string }[];
  oeGroups: { owner: string; refs: { raw: string; normalized: string }[] }[];
  aftermarketRefs: { type: string; brand: string; raw: string }[];
  packContents: { name: string; slug: string; price: number }[];
  /** The shop's links, then parts bought together in 2+ orders; empty when neither. */
  boughtTogether: Product[];
  compatibility: { total: number; vehicles: CompatibleVehicle[] };
  manufacturer: {
    name: string;
    legalName: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
  } | null;
  leadTime: string | null;
};

/** A part beside others of its kind (components/ui/compare): with what tells them apart. */
export type Compared = Product & Pick<ProductDetail, 'axle' | 'side' | 'specs'>;

/** The parts as the lists showed them, by the page they open (see `glimpse`). */
const seen = new Map<string, { product: Product; engineId: string | undefined }>();
const SEEN_MAX = 60;

const PREFETCH_MS = 5_000;
const prefetched = new Map<string, { promise: Promise<ProductDetail>; at: number }>();

function loadProduct(slug: string, engineId: string | undefined, signal?: AbortSignal): Promise<ProductDetail> {
  const params = engineId ? `?engine=${encodeURIComponent(engineId)}` : '';
  return get<ProductDetail>(`/api/v1/products/${encodeURIComponent(slug)}${params}`, { signal, fresh: true }).then((p) => ({
    ...p,
    category: { ...p.category, name: categoryName(p.category.slug, p.category.name) },
    family: { ...p.family, name: categoryName(p.family.slug, p.family.name) },
  }));
}

export const productApi = {
  /** One push the first time this part is back on the shelf. */
  alertWhenBack: (slug: string, pushToken: string, locale: string) =>
    send<{ subscribed: boolean }>(`/api/v1/products/${encodeURIComponent(slug)}/stock-alert`, { method: 'POST', body: { token: pushToken, locale } }),
  stopAlert: (slug: string, pushToken: string) =>
    send<{ subscribed: boolean }>(`/api/v1/products/${encodeURIComponent(slug)}/stock-alert`, { method: 'DELETE', body: { token: pushToken } }),

  /**
   * Always asked fresh. A product page is where the customer decides to buy,
   * and a price or a stock line from twenty minutes ago in this session's
   * cache is exactly the wrong thing to decide on.
   *
   * The one exception is a few seconds old: `prefetch`, started when a
   * finger lands on the card, is taken up by the page that tap opens — the
   * same request, begun ~150 ms earlier, not a stale copy.
   */
  bySlug: (slug: string, engineId: string | undefined, signal?: AbortSignal) => {
    const key = `${slug}|${engineId ?? ''}`;
    const early = prefetched.get(key);
    prefetched.delete(key);
    if (early && Date.now() - early.at < PREFETCH_MS) return early.promise;
    return loadProduct(slug, engineId, signal);
  },

  /** This part and up to three others of its kind: the first is this one (the website's compareProducts). */
  compare: (slug: string, engineId: string | undefined, signal?: AbortSignal) =>
    get<{ products: Compared[] }>(`/api/v1/products/${encodeURIComponent(slug)}/compare${engineId ? `?engine=${encodeURIComponent(engineId)}` : ''}`, { signal }).then((r) => r.products),

  /**
   * The part as the list that was tapped showed it, for the page to open on:
   * its picture, name, price and verdict are there from the first frame, and
   * the shop's answer replaces them when it comes. Only for the car the list
   * was judged against. The basket is priced by the shop, never from this.
   */
  glimpse: (slug: string, engineId: string | undefined): Product | null => {
    const was = seen.get(slug);
    return was && was.engineId === engineId ? was.product : null;
  },

  /** Start loading a product page on press-in (see bySlug), and keep what the list says of it. Errors are left to the page. */
  prefetch: (product: Product, engineId: string | undefined) => {
    const { slug } = product;
    seen.delete(slug);
    seen.set(slug, { product, engineId });
    if (seen.size > SEEN_MAX) seen.delete(seen.keys().next().value!);
    const key = `${slug}|${engineId ?? ''}`;
    const early = prefetched.get(key);
    if (early && Date.now() - early.at < PREFETCH_MS) return;
    const promise = loadProduct(slug, engineId);
    promise.catch(() => prefetched.delete(key));
    prefetched.set(key, { promise, at: Date.now() });
  },
};
