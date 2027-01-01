// Scratch: every shopper screen as an iPhone shows it. node e2e/.tour.mjs OUT light|dark fr-FR|ar-TN [names]
import { APP_URL, addBmw, open, testAccount, scrollTo } from './lib/drive.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [OUT, THEME = 'light', LOCALE = 'fr-FR', ONLY = ''] = process.argv.slice(2);
const only = ONLY ? ONLY.split(',') : null;
const SHOP = 'http://localhost:3000';
const json = async (path, init = {}) => { const res = await fetch(`${SHOP}${path}`, { ...init, headers: { 'content-type': 'application/json', ...(init.headers ?? {}) } }); return { status: res.status, body: await res.json().catch(() => null) }; };
const CACHE = '/tmp/claude-0/s/497557029312/scratchpad/openui/account.json';
let acc = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : null;
if (acc && (await json('/api/v1/account', { headers: { authorization: `Bearer ${acc.token}` } })).status !== 200) acc = null;
if (!acc) {
  const a = await testAccount('Nour Essai');
  const parts = (await json('/api/v1/catalogue/products?inStock=1')).body.data.products;
  const auth = { authorization: `Bearer ${a.token}` };
  const order = async (items) => (await json('/api/v1/orders', { method: 'POST', headers: auth, body: JSON.stringify({ customerName: 'Nour Essai', phone: '22334455', governorate: 'Tunis', address: '12 rue de Marseille, Tunis', deliveryMethod: 'DELIVERY', paymentMethod: 'COD', items }) })).body;
  const one = await order([{ productId: parts[0].id, qty: 1 }]);
  const two = await order([{ productId: parts[3].id, qty: 2 }, { productId: parts[5].id, qty: 1 }]);
  const staff = (await json('/api/v1/admin/session', { method: 'POST', body: JSON.stringify({ email: 'admin@automotive-pieces-auto.tn', password: 'admin1234' }) })).body.data.token;
  const sa = { authorization: `Bearer ${staff}` };
  const move = async (ref, list) => { const id = (await json(`/api/v1/admin/orders?q=${ref}`, { headers: sa })).body.data.orders[0].id; for (const status of list) await json(`/api/v1/admin/orders/${id}/status`, { method: 'POST', headers: sa, body: JSON.stringify({ status }) }); };
  await move(one.data.ref, ['CONFIRMED', 'PREPARED', 'SHIPPED', 'DELIVERED']);
  await move(two.data.ref, ['CONFIRMED', 'PREPARED', 'SHIPPED']);
  acc = { ...a, refs: [one.data.ref, two.data.ref], slugs: parts.slice(0, 8).map((p) => p.slug), parts };
  writeFileSync(CACHE, JSON.stringify(acc));
}
const { browser, page } = await open({ width: Number(process.env.W ?? 402), height: Number(process.env.H ?? 874), token: acc.token, theme: THEME, locale: LOCALE });
await addBmw(page);
await page.evaluate(() => {
  const id = JSON.parse(localStorage.getItem('apa-vehicle')).state.active.engineId;
  localStorage.setItem('apa-vehicle-care', JSON.stringify({ state: { byEngine: { [id]: { mileageKm: 142300, mileageAt: new Date().toISOString(), oilChangeKm: 136000, oilIntervalKm: 10000, inspectionDue: new Date(Date.now() + 23 * 864e5).toISOString().slice(0, 10), insuranceDue: new Date(Date.now() + 190 * 864e5).toISOString().slice(0, 10) } } }, version: 0 }));
});
const engine = await page.evaluate(() => JSON.parse(localStorage.getItem('apa-vehicle')).state.active.engineId);
const click = (id) => async (p) => { await p.getByTestId(id).first().click(); await p.waitForTimeout(1100); };
const down = (y) => async (p) => { await scrollTo(p, y); await p.waitForTimeout(500); };
const shots = [
  ['home', '/'], ['home2', '/', down(520)], ['catalogue', '/catalogue'], ['catalogue2', '/catalogue', down(600)], ['famille', '/famille/freinage'], ['famille2', '/famille/filtres', down(500)],
  ['produit', `/produit/${acc.slugs[1]}`], ['produit2', `/produit/${acc.slugs[1]}`, down(620)], ['produit3', `/produit/${acc.slugs[1]}`, down(1300)], ['pieces', '/pieces-compatibles'], ['recherche', '/recherche'], ['resultats', '/recherche?q=filtre'], ['zero', '/recherche?q=xkqzw'],
  ['travaux', '/travaux/vidange'], ['marque', '/marque/bosch'], ['compte', '/compte'], ['compte2', '/compte', down(600)], ['commandes', '/compte/commandes'], ['suivi', `/suivi/${acc.refs[1]}`], ['suivi2', `/suivi/${acc.refs[1]}`, down(620)], ['confirmation', `/commande/confirmation/${acc.refs[1]}`],
  ['profil', '/compte/profil'], ['parametres', '/compte/parametres'], ['apparence', '/compte/apparence'], ['adresses', '/compte/adresses'], ['aide', '/aide'], ['questions', '/compte/questions'],
  ['garage', '/garage'], ['garage2', '/garage', down(500)], ['vehicules', '/garage/vehicules'], ['fiche', `/garage/vehicule/${engine}`], ['ajouter', '/garage/ajouter'], ['modeles', '/garage/ajouter/bmw'], ['moteurs', '/garage/ajouter/bmw/serie-1-e87'], ['vin', '/garage/vin'], ['trouver', '/trouver'], ['retrouver', '/compte/retrouver'], ['retour', `/retour/${acc.refs[0]}`],
].filter(([n]) => !only || only.includes(n));
const name = (n) => `${OUT}/${n}-${THEME}${LOCALE === 'ar-TN' ? '-ar' : ''}.png`;
await Promise.all([0, 1, 2].map(async (k) => {
  const p = k === 0 ? page : await page.context().newPage();
  if (k) await p.setViewportSize(page.viewportSize());
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
  for (const [n, u, then] of shots.filter((_, i) => i % 3 === k)) {
    try {
      await p.goto(`${APP_URL}${u}`, { waitUntil: 'networkidle' }); await p.waitForTimeout(1600);
      if (then) await then(p);
      await p.screenshot({ path: name(n) });
    } catch (e) { console.log(n, String(e).split('\n')[0]); }
  }
}));
await browser.close();
console.log('done', shots.length);
