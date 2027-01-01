import type { ShopSettings } from '@/api/shop';
import type { DictKey } from '@/i18n/dictionaries';
import type { CheckoutDetails } from '@/store/checkout';
import { DELEGATIONS } from './delegations';
import { estimateDelivery, type DeliveryEstimate } from './delivery-estimate';

/**
 * A Tunisian number's 8 digits, first digit 2–9, with +216 / 00216 and any
 * separators taken off — or null. The website's rule (lib/validation), so the
 * app refuses a nine-digit number before the shop has to.
 */
export function tunisianDigits(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('00216')) d = d.slice(5);
  else if (d.length === 11 && d.startsWith('216')) d = d.slice(3);
  return /^[2-9]\d{7}$/.test(d) ? d : null;
}

/** The same number as it is written down here, "+216 20 111 222", and never broken at the end of a line; as it was typed when it is not one. */
export function phoneText(typed: string): string {
  const d = tunisianDigits(typed);
  return d ? ['+216', d.slice(0, 2), d.slice(2, 5), d.slice(5)].join('\u00a0') : typed.trim();
}

/**
 * A number while it is being typed, in the groups it is written in here:
 * "22 334 4". Its country, pasted with it, is already said beside the field.
 *
 * Changed in its middle it is left as it was typed: the caret is there, and
 * regrouping would throw it to the end.
 */
export function phoneAsTyped(next: string, before: string): string {
  const bare = (s: string) => {
    const d = s.replace(/\D/g, '');
    return d.startsWith('00216') ? d.slice(5) : d.startsWith('216') && d.length > 8 ? d.slice(3) : d;
  };
  const d = bare(next);
  const was = bare(before);
  if (d.length > 8 || !(d.startsWith(was) || was.startsWith(d))) return next;
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5)].filter(Boolean).join(' ');
}

export type CheckoutField = 'customerName' | 'phone' | 'email' | 'governorate' | 'delegation' | 'address';

/**
 * What is wrong with the delivery form, before it is sent.
 *
 * The shop is the authority: `POST /api/v1/orders` validates with the
 * website's own `lib/validation.ts` and names the field it refused, and the
 * payment step shows that. These checks exist so the customer hears about an
 * empty phone number on the screen where they typed it, not one screen later
 * — and they use the website's thresholds and its sentences, so the two can
 * only disagree if the website tightens a rule, in which case the server's
 * answer still reaches the customer.
 */
export function checkoutProblems(d: CheckoutDetails): Partial<Record<CheckoutField, DictKey>> {
  const out: Partial<Record<CheckoutField, DictKey>> = {};

  const name = d.customerName.trim();
  const letters = (name.match(/\p{L}/gu) ?? []).length;
  if (name.includes('@')) out.customerName = 'checkout.err.customerNameEmail';
  else if (name.length < 2 || letters < 2) out.customerName = 'checkout.err.customerName';

  if (!tunisianDigits(d.phone)) out.phone = 'checkout.err.phone';

  const email = d.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) out.email = 'checkout.err.email';

  // Where a driver goes. Collected in store, the shop is the place.
  if (d.deliveryMethod === 'DELIVERY') {
    if (!d.governorate) out.governorate = 'checkout.err.governorate';
    else if (DELEGATIONS[d.governorate] && !d.delegation) out.delegation = 'checkout.err.delegation';
    if (d.address.trim().length < 5) out.address = 'checkout.err.address';
  }

  return out;
}

/**
 * The delay the shop publishes for a governorate, in the shop's own words —
 * "24h" for Grand Tunis, "48–72h" elsewhere — or null when it has published
 * none. Never a date: a delay the shop committed to is information, a date
 * computed from it is a promise nobody made.
 */
export function deliveryDelay(settings: ShopSettings, governorate: string): string | null {
  if (!governorate) return settings.delivery.grandTunis && settings.delivery.regions
    ? `${settings.delivery.grandTunis} · ${settings.delivery.regions}`
    : settings.delivery.grandTunis ?? settings.delivery.regions;
  return settings.grandTunis.includes(governorate) ? settings.delivery.grandTunis : settings.delivery.regions;
}

/**
 * The shop's two delays as one span, for a tile too small for both sentences:
 * "24h" and "48–72h" read "24–72h". Only when both are in hours; anything
 * else the shop wrote is joined as it was written.
 */
export function delaySpan(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  const hours = (s: string) => (/^\s*[\d\s–-]+h\s*$/i.test(s) ? (s.match(/\d+/g) ?? []).map(Number) : null);
  const x = hours(a);
  const y = hours(b);
  if (!x || !y || !x.length || !y.length) return `${a} / ${b}`;
  const all = [...x, ...y];
  return `${Math.min(...all)}–${Math.max(...all)}h`;
}

/**
 * The date the shop's settings promise for an order going to `governorate`
 * now (lib/delivery-estimate) — the same sum the shop does when the order
 * arrives, and stores. Null without a governorate, or when the shop has not
 * stated a cut-off: the delay as written is shown then, as before.
 */
export function estimateFor(settings: ShopSettings, governorate: string, now = new Date()): DeliveryEstimate | null {
  if (!governorate) return null;
  return estimateDelivery({
    now,
    delay: settings.grandTunis.includes(governorate) ? settings.delivery.grandTunis : settings.delivery.regions,
    cutoff: settings.delivery.cutoff,
    window: settings.delivery.window,
    days: settings.delivery.days,
  });
}
