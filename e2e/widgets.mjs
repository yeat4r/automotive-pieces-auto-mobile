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
const inside = (id) => page.getByTestId(id).last().innerText().then((t) => t.replace(/\u00a0/g, ' ')).catch(() => '');
const kept = () => page.evaluate(() => localStorage.getItem('apa-live-orders') ?? '');

try {
  // The car.
  await addBmw(page);
  await go('/garage');
  check((await page.getByTestId('care-panel').getAttribute('aria-label')) === 'Ajoutez votre kilométrage et vos dates', 'garage: three empty dials ask for the owner’s numbers');
  await page.getByTestId('care-panel').click();
  await page.waitForTimeout(1200);
  await page.getByLabel('Kilométrage actuel').fill('142300');
  await page.getByLabel('Dernière vidange à (km)').fill('136000');
  await page.getByLabel('Vidange tous les (km)').fill('10000');
  await tap(page, 'Enregistrer');
  check((await inside('dial-oil')).replace(/\s/g, ' ').includes('3 700'), 'car: the oil’s dial counts from the numbers just typed', await inside('dial-oil'));
  check((await inside('dial-insurance')).includes('+'), 'car: a date not given is an empty dial, not a guess');
  await go('/compte/widgets');
  const car = (await inside('widget-CarWidget')).replace(/\s+/g, ' ');
  check(car.includes('BMW Série 1 (E87)') && car.includes('3 700') && !car.includes('Assurance'), 'widget: the car, with the one dial its owner filled', car);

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
  check((await x('garage-tile-info')) > (await x('garage-tile-add')), 'arabic: the first tile stands on the right');
  check((await x('dial-oil')) > (await x('dial-insurance')), 'arabic: and so does the first dial');
  check(before.length === 0, 'no console errors', before.slice(0, 3));
} catch (e) {
  check(false, 'widgets', String(e).split('\n')[0]);
}
await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall good');
process.exit(failures ? 1 : 0);
