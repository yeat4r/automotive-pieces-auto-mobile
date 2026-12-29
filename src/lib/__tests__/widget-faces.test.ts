import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { translator } from '@/i18n/translate';
import type { Order } from '@/api/orders';
import { liveFrom, type LiveOrder } from '@/lib/live-order';

import { activeOrder } from '../active-order';
import { careDials, mostPressing } from '../care';
import { dialArc, roadShare, roadSvg } from '../dashboard-art';
import { carFace, deliveredUntil, orderFace, overDays, quickFace } from '../widget-faces';

const t = translator('fr');
const now = new Date('2026-12-22T16:00:00Z');
const live = (o: Partial<LiveOrder>): LiveOrder => ({ status: 'SHIPPED', method: 'DELIVERY', estimate: null, late: false, since: '2026-12-22T09:00:00Z', seenAt: '2026-12-22T15:30:00Z', ...o });
const orders = [
  { ref: 'CMD-1', placedAt: '2026-12-20T09:00:00Z' },
  { ref: 'CMD-2', placedAt: '2026-12-21T09:00:00Z' },
];
const vehicle = { makeId: 'a', makeName: 'BMW', makeSlug: 'bmw', modelId: 'b', modelName: 'Série 1', modelSlug: 's1', engineId: 'e1', engineName: '116i' };

/** iOS keeps a widget's props in UserDefaults, which throws on null. */
const plain = (v: unknown): boolean =>
  v !== null && v !== undefined && (typeof v !== 'object' || (Array.isArray(v) ? v.every(plain) : Object.values(v as object).every(plain)));

describe('the order worth showing', () => {
  it('is the most recent still on its way', () => {
    assert.equal(activeOrder(orders, { 'CMD-1': live({}), 'CMD-2': live({ status: 'PENDING' }) }, now)?.ref, 'CMD-2');
    assert.equal(activeOrder(orders, { 'CMD-1': live({}), 'CMD-2': live({ status: 'DELIVERED' }) }, now)?.ref, 'CMD-1');
  });
  it('is one delivered in the last day when none is on its way, then nothing', () => {
    const state = { 'CMD-2': live({ status: 'DELIVERED' }) };
    assert.equal(activeOrder(orders, state, now)?.ref, 'CMD-2');
    assert.equal(activeOrder(orders, state, new Date('2026-12-23T09:00:01Z')), null);
  });
  it('never guesses the state of an order the shop has not told us about', () => {
    assert.equal(activeOrder(orders, {}, now), null);
  });
  it('is never a cancelled one, nor one that left the phone', () => {
    assert.equal(activeOrder(orders, { 'CMD-2': live({ status: 'CANCELLED' }) }, now), null);
    assert.equal(activeOrder([], { 'CMD-2': live({}) }, now), null);
  });
});

describe('the order widget', () => {
  const face = (o: Partial<LiveOrder>, at = now) => orderFace({ orders, live: { 'CMD-2': live(o) }, t, locale: 'fr', now: at });
  const estimate = { from: '2026-12-23', to: '2026-12-23', window: null };

  it('says the state, the promised day and where it is on the road', () => {
    const f = face({ estimate });
    assert.equal(f.status, 'Expédiée');
    assert.match(f.line, /^Arrivée demain$/);
    assert.deepEqual([f.step, f.steps], [3, 5]);
    assert.equal(f.url, 'automotivepiecesauto://suivi/CMD-2');
  });
  it('names a day that is close, and puts it on a calendar page', () => {
    assert.equal(face({ estimate }, new Date('2026-12-23T08:00:00Z')).line, 'Arrivée aujourd’hui');
    assert.match(face({ estimate }, new Date('2026-12-21T08:00:00Z')).line, /^Arrivée mer\. 23 déc\.$/);
    const f = face({ estimate });
    assert.deepEqual([f.leafTop, f.leafDay.replace(/[\u2066\u2069]/g, ''), f.leafFoot], ['mer.', '23', 'déc.']);
    const several = face({ estimate: { from: '2026-12-28', to: '2026-12-30', window: null } });
    assert.deepEqual([several.leafTop, several.leafDay.replace(/[\u2066\u2069]/g, '')], ['', '28–30']);
    for (const none of [{ estimate, late: true }, { estimate, status: 'DELIVERED' as const }, { estimate: { from: '2026-12-31', to: '2027-01-02', window: null } }]) assert.equal(face(none).leafDay, '');
  });
  it('turns to "today" by itself at midnight', () => {
    const entries = overDays((at) => orderFace({ orders, live: { 'CMD-2': live({ estimate }) }, t, locale: 'fr', now: at }), now, 3);
    assert.deepEqual(entries.map((e) => e.props.line).slice(0, 2), ['Arrivée demain', 'Arrivée aujourd’hui']);
  });
  it('does not repeat a day that has passed, nor one the shop said it will miss', () => {
    assert.match(face({ estimate }, new Date('2026-12-24T10:00:00Z')).line, /^Passée le/);
    assert.equal(face({ estimate, late: true }).line, 'Un peu de retard');
  });
  it('has no "Expédiée" for an order collected in store', () => {
    const f = face({ method: 'PICKUP', status: 'SHIPPED' });
    assert.equal(f.status, 'Prête à retirer');
    assert.deepEqual([f.step, f.steps], [2, 4]);
  });
  it('reads from the right in Arabic, even when the line opens on a figure', () => {
    const f = orderFace({ orders, live: { 'CMD-2': live({ status: 'DELIVERED' }) }, t: translator('ar'), locale: 'ar', now });
    assert.match(f.line, /^\u200f22 /);
    assert.doesNotMatch(face({ status: 'DELIVERED' }).line, /\u200f/);
  });
  it('says nobody’s name, address or price, and holds nothing iOS would refuse', () => {
    for (const f of [face({ estimate }), face({ status: 'DELIVERED' }), orderFace({ orders: [], live: {}, t, locale: 'ar', now })]) {
      assert.ok(plain(f), JSON.stringify(f));
      assert.doesNotMatch(JSON.stringify(f), /DT|Tunis/);
    }
  });
});

describe('what is remembered of an order', () => {
  const order = { ref: 'CMD-2', status: 'SHIPPED', createdAt: '2026-12-20T09:00:00Z', deliveryMethod: 'DELIVERY', governorate: 'Tunis', customerName: 'Sami', phone: '22334455', address: 'rue', history: [{ status: 'PENDING', at: '2026-12-20T09:00:00Z' }, { status: 'SHIPPED', at: '2026-12-22T09:00:00Z' }] } as unknown as Order;

  it('counts the arrival from the shop’s own delay when no day was promised', () => {
    assert.deepEqual(liveFrom(order, '24h', now).estimate, { from: '2026-12-23', to: '2026-12-23', window: null });
    assert.equal(liveFrom(order, null, now).estimate, null);
    assert.equal(liveFrom({ ...order, status: 'PENDING' } as Order, '24h', now).estimate, null);
  });
  it('is never who, where or how much', () => {
    assert.deepEqual(Object.keys(liveFrom(order, '24h', now)).sort(), ['estimate', 'late', 'method', 'seenAt', 'since', 'status']);
  });
});

describe('the car widget', () => {
  const care = { mileageKm: 142300, oilChangeKm: 136000, oilIntervalKm: 10000, inspectionDue: '2027-01-14', insuranceDue: '2027-05-01' };

  it('draws the owner’s own numbers', () => {
    const dials = careDials(care, now);
    assert.deepEqual(dials.map((d) => [d.kind, d.amount, d.tone]), [['oil', 3700, 'fine'], ['inspection', 23, 'soon'], ['insurance', 130, 'fine']]);
    assert.ok(Math.abs(dials[0].share - 0.37) < 1e-9);
    assert.equal(mostPressing(dials)?.kind, 'inspection');
  });
  it('says what each dial counts to, and when an old mileage was read', () => {
    const f = carFace({ vehicle, care: { ...care, mileageAt: '2026-10-01T09:00:00Z' }, t, locale: 'fr', now });
    assert.deepEqual(f.dials.map((d) => d.until.replace(/[\u2066\u2069\u202f]/g, '')), ['146000 km', '14 janv.', '1 mai']);
    assert.equal(f.reading, 'Relevé le 1 oct.');
    assert.equal(carFace({ vehicle, care: { ...care, mileageAt: '2026-12-10T09:00:00Z' }, t, locale: 'fr', now }).reading, '');
    assert.deepEqual(quickFace(t, 'fr', true).actions.map((a) => a.icon), ['photo', 'fits', 'garage', 'orders']);
  });
  it('reads empty and below zero once overdue', () => {
    const f = carFace({ vehicle, care: { inspectionDue: '2026-12-12' }, t, locale: 'fr', now });
    assert.equal(f.dials[0].share, 0);
    assert.equal(f.dials[0].value, '−10');
  });
  it('invites when there is nothing to draw', () => {
    assert.equal(carFace({ vehicle: null, t, locale: 'fr', now }).note, 'Ajoutez votre voiture');
    const bare = carFace({ vehicle, t, locale: 'fr', now });
    assert.deepEqual([bare.dials.length, bare.name], [0, 'BMW Série 1']);
    assert.ok(plain(bare) && plain(quickFace(t, 'ar')));
  });
  it('counts down by itself, one entry a day, for a phone whose app is closed', () => {
    const entries = overDays((at) => carFace({ vehicle, care, t, locale: 'fr', now: at }), now, 30);
    assert.equal(entries.length, 31);
    assert.equal(entries[1].props.dials[1].value, '22');
    assert.equal(entries[24].props.dials[1].tone, 'late');
  });
  it('drops "Livrée" a day later without the app', () => {
    const state = { 'CMD-2': live({ status: 'DELIVERED' }) };
    const entries = overDays((at) => orderFace({ orders, live: state, t, locale: 'fr', now: at }), now, 3, deliveredUntil(state));
    assert.deepEqual(entries.map((e) => e.props.on), [true, false]);
    assert.equal(entries[1].date.toISOString(), '2026-12-23T09:00:00.000Z');
  });
});

describe('the drawings', () => {
  it('fills an arc from the lower left, clockwise', () => {
    assert.match(dialArc(50, 40, 1), /^M 21\.72 78\.28 A 40 40 0 1 1 78\.28 78\.28$/);
    assert.match(dialArc(50, 40, 0.5), / 0 0 1 50 10$/);
  });
  it('puts the truck at its step, both ends included', () => {
    assert.deepEqual([0, 2, 4, 9].map((s) => roadShare(s, 5)), [0, 0.5, 1, 1]);
    assert.match(roadSvg({ width: 200, step: 4, steps: 5, ground: 'dark' }), /circle cx="185"/);
  });
});
