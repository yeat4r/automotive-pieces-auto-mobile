/**
 * Writes shop.json and who.json again, from a shop on this machine
 * (`npm run dev` in the website's folder, with its test data).
 *
 *   node tests/iphone/record.mjs
 *
 * It makes a customer with two orders and answers every question the tests
 * ask. The customer's key and the staff's are used here and kept nowhere.
 */
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';

const here = new URL('.', import.meta.url).pathname;
const ask = async (path, { token, body } = {}) => {
  const response = await fetch(`http://127.0.0.1:3000/api/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()).data;
};

const customer = await ask('/auth/signup', { body: { name: 'Nour Essai', email: `iphone.${Date.now()}@exemple.tn`, phone: '20111222', password: 'Piston-bleu-42' } });
const staff = await ask('/admin/session', { body: { email: process.env.STAFF_EMAIL ?? 'admin@automotive-pieces-auto.tn', password: process.env.STAFF_PASSWORD ?? 'admin1234' } });
const engine = (await ask('/vehicles/engines?make=bmw&model=serie-1-e87'))[0];
const parts = (await ask(`/catalogue/products?engine=${engine.id}&fits=1`)).products.filter((part) => part.availability === 'IN_STOCK');

const order = async (part, states) => {
  const { ref } = await ask('/orders', {
    token: customer.token,
    body: { customerName: 'Nour Essai', phone: '20 111 222', governorate: 'Tunis', address: '5 rue du Soir', deliveryMethod: 'DELIVERY', paymentMethod: 'COD', items: [{ productId: part.id, qty: 1 }] },
  });
  const { id } = (await ask(`/admin/orders?q=${ref}`, { token: staff.token })).orders[0];
  for (const status of states) await ask(`/admin/orders/${id}/status`, { token: staff.token, body: { status } });
  return { ref, id };
};
const coming = await order(parts[0], ['CONFIRMED', 'PREPARED', 'SHIPPED']);
const delivered = await order(parts[1], ['CONFIRMED', 'PREPARED', 'SHIPPED', 'DELIVERED']);

const { id, slug, name, sku } = parts[0];
const car = { makeId: 'bmw', makeName: 'BMW', makeSlug: 'bmw', modelId: 'e87', modelName: 'Série 1 (E87)', modelSlug: 'serie-1-e87', engineId: engine.id, engineName: engine.name };
writeFileSync(`${here}who.json`, `${JSON.stringify({ car, part: { id, slug, name, sku }, coming: coming.ref, comingId: coming.id, delivered: delivered.ref }, null, 2)}\n`);
rmSync(`${here}shop.json`, { force: true });

// One after the other, for they all write in the same file; and on one phone, for both ask the same questions.
const { status } = spawnSync('npm', ['run', 'test:iphone', '--', '--runInBand', '--selectProjects', 'iOS 26'], {
  cwd: new URL('../..', import.meta.url).pathname,
  stdio: 'inherit',
  env: { ...process.env, RECORD: '1', CUSTOMER: customer.token, STAFF: staff.token },
});
process.exit(status ?? 1);
