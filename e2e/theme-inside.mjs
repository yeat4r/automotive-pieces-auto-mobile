import { APP_URL, addBmw, open, testAccount } from './lib/drive.mjs';
import { readThrough } from './lib/contrast.mjs';

/**
 * Day and night, past the door: the customer's own screens, everything that
 * opens over a screen — sheets, forms with their mistakes shown, the map —
 * and the shop's own area. Each word and icon is measured against what is
 * really painted behind it, by day and by night (lib/contrast).
 *
 * A sheet is where this goes wrong unseen: a chosen chip kept its navy words
 * when it turned navy, and no page scan ever opened the form it was in.
 *
 * It places its own orders, on this machine only. One hour alone:
 * `THEME=dark node e2e/theme-inside.mjs`.
 */
const SHOP = process.env.SHOP_URL ?? 'http://localhost:3000';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(SHOP)) {
  console.log(`refusing to place orders against ${SHOP}`);
  process.exit(1);
}
let failures = 0;
const check = (ok, what, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail)}` : ''}`);
};
const api = async (path, { token, body } = {}) => {
  const res = await fetch(`${SHOP}/api/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return (await res.json().catch(() => null))?.data;
};

// ---- one customer with an order on its way and one delivered, and the shop's own session
const customer = await testAccount('Nour Essai');
const staff = (await api('/admin/session', { body: { email: process.env.STAFF_EMAIL ?? 'admin@automotive-pieces-auto.tn', password: process.env.STAFF_PASSWORD ?? 'admin1234' } })).token;
const parts = (await api('/catalogue/products?inStock=1')).products;
const order = async (part, states) => {
  const { ref } = await api('/orders', {
    token: customer.token,
    body: { customerName: 'Nour Essai', phone: '20 111 222', governorate: 'Tunis', address: '5 rue du Soir', deliveryMethod: 'DELIVERY', paymentMethod: 'COD', items: [{ productId: part.id, qty: 1 }] },
  });
  const { id } = (await api(`/admin/orders?q=${ref}`, { token: staff })).orders[0];
  for (const status of states) await api(`/admin/orders/${id}/status`, { token: staff, body: { status } });
  return { ref, id };
};
const [coming, delivered] = await Promise.all([order(parts[0], ['CONFIRMED', 'PREPARED', 'SHIPPED']), order(parts[1], ['CONFIRMED', 'PREPARED', 'SHIPPED', 'DELIVERED'])]);

const press = (p, name) => p.getByRole('button', { name }).last().click();
const word = (p, text) => p.getByText(text).last().click();
/** What opens over a screen: where, then how. Each is read as it stands open. */
const OVER = {
  'other choices for a job': ['/travaux/vidange', (p) => p.locator('[data-testid^="others-"]').first().click()],
  'parts side by side': [`/produit/${parts[0].slug}`, (p) => p.getByTestId('compare').last().scrollIntoViewIfNeeded()],
  'a line pushed aside': [
    '/panier',
    async (p) => {
      const box = await p.getByRole('button', { name: 'Un de plus' }).last().boundingBox();
      const y = box.y - 34;
      await p.mouse.move(300, y);
      await p.mouse.down();
      for (let i = 1; i <= 8; i++) { await p.mouse.move(300 - i * 14, y); await p.waitForTimeout(16); }
      await p.waitForTimeout(120);
      await p.mouse.up();
    },
  ],
  'sort sheet': ['/famille/filtres?familyName=Filtres', (p) => press(p, /Trier/)],
  'language sheet': ['/compte', (p) => press(p, /^Langue/)],
  'car sheet': [`/produit/${parts[0].slug}`, (p) => word(p, 'Changer')],
  'oil sheet': ['/garage', (p) => p.getByTestId('dial-oil').last().click()],
  'date sheet': ['/garage', (p) => p.getByTestId('dial-insurance').last().click()],
  'password sheet': ['/compte/securite', (p) => p.getByTestId('security-password').last().click()],
  'vehicle options': ['/garage/vehicules', (p) => p.locator('[aria-label^="Options du véhicule"]').first().click()],
  'address form': ['/commande/livraison', (p) => word(p, 'Ajouter votre adresse')],
  'address form, with its mistakes': ['/commande/livraison', (p) => press(p, /^Commander/)],
  governorates: ['/commande/livraison', async (p) => { await word(p, 'Ajouter votre adresse'); await p.waitForTimeout(700); await press(p, /Gouvernorat/); }],
  'map picker': ['/commande/livraison', async (p) => { await word(p, 'Ajouter votre adresse'); await p.waitForTimeout(700); await word(p, 'Placez votre porte sur'); }],
  'contact form': ['/commande/livraison', (p) => word(p, 'Nour Essai')],
  'saved address form': ['/compte/adresses', (p) => press(p, /Nouvelle adresse/)],
  'return, a reason chosen': [`/retour/${delivered.ref}`, (p) => p.getByRole('radio').filter({ hasText: 'plus besoin' }).last().click()],
};
const MINE = ['/compte', '/compte/commandes', `/suivi/${coming.ref}`, `/suivi/${delivered.ref}`, `/retour/${delivered.ref}`, `/commande/confirmation/${coming.ref}`, '/commande/livraison', '/compte/profil', '/compte/adresses', '/compte/securite', '/compte/questions', '/compte/supprimer', '/demande', '/garanties'];

async function inside(theme) {
  const { browser, page, errors } = await open({ theme, token: customer.token });
  // Every page reads the same few orders again, and the shop limits how often one address may: once from it, then from here.
  const said = new Map();
  await page.context().route(/\/api\/v1\/(orders\/CMD-[^/]+|account\/orders)$/, async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const url = r.request().url();
    if (!said.has(url)) said.set(url, r.fetch().then(async (res) => ({ status: res.status(), headers: res.headers(), body: await res.body() })));
    await r.fulfill(await said.get(url));
  });
  await addBmw(page);
  await page.goto(`${APP_URL}/produit/${parts[0].slug}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Ajouter au panier/ }).first().click();
  await page.waitForTimeout(900);
  const poor = [];
  const unopened = [];
  let measured = 0;
  const read = async (p, name, screens) => {
    const found = await readThrough(p, { screens });
    measured += found.measured;
    poor.push(...found.poor.map((x) => ({ on: name, ...x })));
  };
  const LANES = 3;
  const jobs = [
    ...MINE.map((route) => async (p) => {
      await p.goto(`${APP_URL}${route}`, { waitUntil: 'networkidle' }).catch(() => {});
      await p.waitForTimeout(1500);
      await read(p, route, 3);
    }),
    ...Object.entries(OVER).map(([name, [route, pull]]) => async (p) => {
      await p.goto(`${APP_URL}${route}`, { waitUntil: 'networkidle' }).catch(() => {});
      await p.waitForTimeout(1500);
      await pull(p).catch((e) => unopened.push(`${name}: ${String(e).split('\n')[0].slice(0, 90)}`));
      await p.waitForTimeout(900);
      await read(p, name, 1);
    }),
  ];
  await Promise.all(
    Array.from({ length: LANES }, async (_, lane) => {
      const p = lane ? await page.context().newPage() : page;
      for (const job of jobs.filter((_, i) => i % LANES === lane)) await job(p);
    }),
  );
  check(unopened.length === 0, `${theme}: every sheet opens`, unopened);
  check(measured > 300, `${theme}: enough was measured to mean something`, measured);
  check(poor.length === 0, `${theme}: signed in, every word and icon reads on ${MINE.length} screens and ${Object.keys(OVER).length} sheets (${measured} measured)`, poor.slice(0, 8));
  check(errors.length === 0, `${theme}: no error on the way`, errors.slice(0, 3));
  await browser.close();
}

async function shop(theme) {
  const { browser, page } = await open({ theme });
  await page.evaluate((t) => localStorage.setItem('apa-staff.session', t), staff);
  const question = (await api('/admin/requests', { token: staff }))?.requests?.[0]?.id;
  const back = (await api('/admin/returns', { token: staff }))?.returns?.[0]?.id;
  const stock = (await api('/admin/products', { token: staff })).products[0].id;
  const routes = ['/gestion', '/gestion/commandes', `/gestion/commandes/${coming.id}`, '/gestion/stock', `/gestion/stock/${stock}`, '/gestion/familles', '/gestion/boutique', '/gestion/messages', question && `/gestion/messages/${question}`, '/gestion/retours', back && `/gestion/retours/${back}`].filter(Boolean);
  let measured = 0;
  const poor = [];
  await Promise.all(
    [0, 1].map(async (lane) => {
      const p = lane ? await page.context().newPage() : page;
      for (const route of routes.filter((_, i) => i % 2 === lane)) {
        await p.goto(`${APP_URL}${route}`, { waitUntil: 'networkidle' }).catch(() => {});
        await p.waitForTimeout(1300);
        const found = await readThrough(p);
        measured += found.measured;
        poor.push(...found.poor.map((x) => ({ route, ...x })));
      }
    }),
  );
  check(measured > 300, `${theme}: the shop's area was really there to measure`, measured);
  check(poor.length === 0, `${theme}: every word and icon reads on the shop's ${routes.length} screens (${measured} measured)`, poor.slice(0, 8));
  await browser.close();
}

const themes = process.env.THEME ? [process.env.THEME] : ['light', 'dark'];
await Promise.all(themes.flatMap((theme) => [inside(theme), shop(theme)]));
console.log(failures ? `\n${failures} failure(s)` : '\nall good');
process.exit(failures ? 1 : 0);
