import { APP_URL, addBmw, open, tap, testAccount } from './lib/drive.mjs';

/**
 * The dashboard: the car's dials, the order on its road, and the home-screen
 * widgets drawn from both (as the app previews them: the same elements
 * Android is handed).
 *
 * What matters most is what leaves: signed out, or once the order is over,
 * nothing of it may stay on a phone's home screen.
 *
 * The widgets on a real home screen are not checked here — nothing but a
 * phone has one. scripts/check-widgets.mjs runs the iPhone's.
 *
 * Local shop only: it places an order and moves it.
 */
const SHOP = process.env.SHOP_URL ?? 'http://localhost:3000';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(SHOP)) {
  console.error('widgets: refuses anything but a local shop');
  process.exit(1);
}
const EMAIL = process.env.STAFF_EMAIL ?? 'admin@automotive-pieces-auto.tn';
const PASSWORD = process.env.STAFF_PASSWORD ?? 'admin1234';

let failures = 0;
const check = (cond, what, detail) => {
  if (!cond) failures++;
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}${!cond && detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`);
};
const json = async (path, init = {}) => {
  const res = await fetch(`${SHOP}${path}`, { ...init, headers: { 'content-type': 'application/json', ...(init.headers ?? {}) } });
  return res.json().catch(() => null);
};

const account = await testAccount('Client Widgets');
const mine = { authorization: `Bearer ${account.token}` };
const part = (await json('/api/v1/catalogue/products?inStock=1')).data.products[0];
const { ref } = (
  await json('/api/v1/orders', {
    method: 'POST',
    headers: mine,
    body: JSON.stringify({ customerName: 'Client Widgets', phone: '22334455', governorate: 'Tunis', address: '12 rue de Marseille, Tunis', deliveryMethod: 'DELIVERY', paymentMethod: 'COD', items: [{ productId: part.id, qty: 1 }] }),
  })
).data;
const staff = { authorization: `Bearer ${(await json('/api/v1/admin/session', { method: 'POST', body: JSON.stringify({ email: EMAIL, password: PASSWORD }) })).data.token}` };
const orderId = (await json(`/api/v1/admin/orders?q=${ref}`, { headers: staff })).data.orders[0].id;
const move = (status) => json(`/api/v1/admin/orders/${orderId}/status`, { method: 'POST', headers: staff, body: JSON.stringify({ status }) });

const { browser, page, errors } = await open({ token: account.token });
const go = async (path, wait = 1800) => {
  await page.goto(`${APP_URL}${path}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(wait);
};
// Without the marks that keep a figure left to right.
const inside = (id) => page.getByTestId(id).last().innerText().then((t) => t.replace(/\u00a0/g, ' ').replace(/[\u2066-\u2069]/g, '')).catch(() => '');
const kept = () => page.evaluate(() => localStorage.getItem('apa-live-orders') ?? '');

try {
  // The car.
  await addBmw(page);
  await go('/garage');
  const dials = await page.locator('[data-testid^="dial-"]').evaluateAll((all) => all.map((d) => d.getAttribute('aria-label')));
  check(dials.join(' | ') === 'Vidange, Ajouter | Contrôle technique, Ajouter | Assurance, Ajouter', 'garage: three dials at rest, each asking for its own numbers', dials);
  await page.getByTestId('dial-oil').click();
  await page.waitForTimeout(1200);
  await page.getByLabel('Kilométrage actuel').fill('142300');
  await page.getByLabel('Dernière vidange à (km)').fill('136000');
  await page.getByLabel('Vidange tous les (km)').fill('10000');
  await tap(page, 'Enregistrer');
  await page.waitForTimeout(1500);
  check(/3 700.*146 000 km/.test((await inside('dial-oil')).replace(/\s+/g, ' ')), 'garage: the oil’s dial counts from the numbers just typed, and says to what', await inside('dial-oil'));
  check((await page.getByTestId('dial-insurance').getAttribute('aria-label')) === 'Assurance, Ajouter', 'garage: a date not given is a dial at rest, not a guess');
  // A date, in one field, that says what it comes to before it is kept.
  await page.getByTestId('dial-insurance').click();
  await page.waitForTimeout(1200);
  await page.getByLabel('Échéance de l’assurance').fill('31/02/2027');
  check((await inside('sheet')).includes('Date au format JJ/MM/AAAA'), 'garage: a day that does not exist is said at once');
  const due = new Date(Date.now() + 40 * 864e5);
  await page.getByLabel('Échéance de l’assurance').fill(`${String(due.getDate()).padStart(2, '0')}/${String(due.getMonth() + 1).padStart(2, '0')}/${due.getFullYear()}`);
  check(/Assurance à renouveler dans (39|40|41) jours/.test(await inside('sheet')), 'garage: and a real one says how long that leaves', await inside('sheet'));
  await tap(page, 'Enregistrer');
  await page.waitForTimeout(1500);
  check(/(39|40|41)\s+jours/.test(await inside('dial-insurance')), 'garage: the dial turns to it', await inside('dial-insurance'));
  // The car's own form has the same numbers, and they are the ones it would keep.
  await go(`/garage/vehicule/${await page.evaluate(() => JSON.parse(localStorage.getItem('apa-vehicle')).state.active.engineId)}`);
  check((await page.getByLabel('Kilométrage actuel').inputValue()) === '142300', 'car: the form knows what the dials were told');
  // A date given on a dial comes into the form, and what is being typed beside it stays.
  await page.getByLabel('Kilométrage actuel').fill('142555');
  await page.getByTestId('dial-inspection').last().click();
  await page.waitForTimeout(1200);
  const sheet = page.getByTestId('sheet').last();
  await sheet.getByLabel('Prochain contrôle technique').fill('15/06/2028');
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await page.waitForTimeout(1500);
  const form = [await page.getByLabel('Prochain contrôle technique').first().inputValue(), await page.getByLabel('Kilométrage actuel').first().inputValue()];
  check(form[0] === '15/06/2028' && form[1] === '142555', 'car: a dial fills its own field of the form and no other', form);
  await page.evaluate(() => { const care = JSON.parse(localStorage.getItem('apa-vehicle-care')); for (const c of Object.values(care.state.byEngine)) { delete c.insuranceDue; delete c.inspectionDue; } localStorage.setItem('apa-vehicle-care', JSON.stringify(care)); });
  await go('/compte/widgets');
  const car = (await inside('widget-CarWidget')).replace(/\s+/g, ' ');
  check(car.includes('BMW Série 1 (E87)') && car.includes('3 700') && !car.includes('Assurance'), 'widget: the car, with the one dial its owner filled', car);

  // The mileage alone, from the garage.
  await go('/garage');
  await page.getByTestId('garage-mileage').click();
  await page.waitForTimeout(1200);
  await page.getByLabel('Ce que dit le compteur (km)').fill('143000');
  await tap(page, 'Enregistrer');
  await page.waitForTimeout(1500);
  check((await inside('garage-hero')).replace(/\s/g, ' ').includes('143 000'), 'garage: the mileage is renewed in one field', await inside('garage-hero'));
  check((await inside('dial-oil')).replace(/\s/g, ' ').includes('3 000'), 'garage: and the oil counts from it', await inside('dial-oil'));
  await page.evaluate(() => {
    const care = JSON.parse(localStorage.getItem('apa-vehicle-care'));
    for (const c of Object.values(care.state.byEngine)) c.mileageAt = new Date(Date.now() - 60 * 864e5).toISOString();
    localStorage.setItem('apa-vehicle-care', JSON.stringify(care));
  });
  await go('/garage');
  check((await inside('garage-old-reading')).includes('Mettre à jour'), 'garage: an old mileage says of when, and offers to renew it');

  // Parts looked at come back where one goes to find a part, newest first — and not on Accueil, which shows none.
  const recent = page.getByTestId('recent-parts');
  const [one, two] = (await json('/api/v1/catalogue/products?inStock=1')).data.products;
  await go(`/produit/${one.slug}`);
  await go('/recherche');
  check((await recent.count()) === 0, 'search: one part seen is nothing to go back to');
  await go(`/produit/${two.slug}`);
  await go('/');
  check((await recent.count()) === 0, 'home: no part is shown there');
  await go('/recherche');
  const seen = await inside('recent-parts');
  check(seen.indexOf(two.name) >= 0 && seen.indexOf(two.name) < seen.indexOf(one.name), 'search: the parts seen, the last one first', seen);
  await page.getByLabel('Effacer les pièces vues récemment').click();
  await page.waitForTimeout(600);
  check((await recent.count()) === 0, 'search: and gone when asked');

  // The order.
  await go(`/suivi/${ref}`);
  check((await inside('track-hero')).includes('En attente'), 'tracking: the state leads the card');
  await page.getByRole('link', { name: 'Retour' }).last().click();
  await page.waitForTimeout(1200);
  check(new URL(page.url()).pathname === '/', 'tracking: opened by a link, it still has the shop behind it', page.url());
  check((await inside('home-order')).includes('En attente'), 'home: the order on its way leads the page');
  await move('CONFIRMED');
  await move('SHIPPED');
  await go(`/suivi/${ref}`);
  await go('/compte/widgets');
  const order = await inside('widget-OrderWidget');
  check(order.includes('Expédiée') && order.includes(ref), 'widget: the order moved, and the widget with it', order);
  await page.getByTestId('widget-size-large').click();
  await page.waitForTimeout(1300);
  const board = (await inside('widget-BoardWidget')).replace(/\s+/g, ' ');
  check(board.includes('Expédiée') && board.includes('BMW Série 1 (E87)') && board.includes('Compatibles'), 'widget: the dashboard has the car, the order and the doors', board);
  await go(`/suivi/${ref}`);
  const promised = (await page.getByTestId('day-leaf').count()) > 0;
  check(promised === (await inside('track-hero')).includes('Arrivée estimée le'), 'tracking: a promised day is on its calendar page');
  await go('/compte/widgets');
  const everything = `${order} ${await kept()}`;
  check(!/Client|22334455|Marseille|DT/.test(everything) && !everything.includes(part.name), 'widget: no name, number, address, price or part, on it or kept for it');

  // Over.
  await move('DELIVERED');
  await go(`/suivi/${ref}`);
  await go('/');
  check((await inside('home-order')).includes('Livrée'), 'home: "Livrée" is said once more');
  await page.evaluate(() => {
    const live = JSON.parse(localStorage.getItem('apa-live-orders'));
    for (const o of Object.values(live.state.byRef)) o.since = new Date(Date.now() - 25 * 3600e3).toISOString();
    localStorage.setItem('apa-live-orders', JSON.stringify(live));
  });
  await go('/');
  check((await page.getByTestId('home-order').count()) === 0, 'home: and a day later it is gone');

  // From here the session is closed on purpose, and the shop answers 401 to it.
  const before = [...errors];

  // Out.
  await go(`/suivi/${ref}`);
  check((await kept()).includes(ref), 'phone: the order is known while signed in');
  await go('/compte');
  await tap(page, 'Se déconnecter');
  await page.waitForTimeout(2500);
  check(!(await kept()).includes(ref), 'phone: signed out, nothing of the order is kept');
  await go('/compte/widgets');
  check((await inside('widget-OrderWidget')).includes('Aucune commande en cours'), 'widget: signed out, no order on the home screen');

  // Arabic, turned round once.
  await page.evaluate(() => localStorage.setItem('apa-locale', 'ar'));
  await go('/garage');
  const x = async (id) => (await page.getByTestId(id).last().boundingBox()).x;
  check((await x('garage-add')) < 60, 'arabic: the way to add a car stands on the left, across from the title');
  check((await x('dial-oil')) > (await x('dial-insurance')), 'arabic: and so does the first dial');
  check(before.length === 0, 'no console errors', before.slice(0, 3));
} catch (e) {
  check(false, 'widgets', String(e).split('\n')[0]);
}
await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall good');
process.exit(failures ? 1 : 0);
