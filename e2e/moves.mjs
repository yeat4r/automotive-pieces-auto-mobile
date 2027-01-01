import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP_URL, addBmw, fillCheckout, open, scrollTo, testAccount } from './lib/drive.mjs';

/**
 * What moves, and what it leaves behind (ARCHITECTURE §48): the basket that
 * comes up when a part goes in, a part held under the finger, a search box
 * that becomes the page's field, a code by SMS, an order that leaves as a
 * tick, answers that grow, a counter pulled to its figure, a van that only
 * rolls for an order on the road. Each is checked for what it says and for
 * what is true once it has stopped; the last phone asks for less motion, and
 * has everything all the same.
 *
 * It places orders and opens an account: local shop only.
 */
const SHOP = process.env.SHOP_URL ?? 'http://localhost:3000';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(SHOP)) {
  console.error('moves.mjs places orders and opens an account; it runs against a local shop only.');
  process.exit(1);
}
const WEBSITE = process.env.WEBSITE_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../automotive-pieces-auto');
const OUTBOX = path.join(WEBSITE, '.sms-outbox.jsonl');
const STAFF = { email: process.env.STAFF_EMAIL ?? 'admin@automotive-pieces-auto.tn', password: process.env.STAFF_PASSWORD ?? 'admin1234' };

let failures = 0;
const check = (cond, what, detail) => {
  if (!cond) failures++;
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}${!cond && detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`);
};
const plain = (s) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
const json = async (p, init = {}) => (await fetch(`${SHOP}${p}`, { ...init, headers: { 'content-type': 'application/json', ...(init.headers ?? {}) } })).json().catch(() => null);
/** The last code texted to a number, from the development outbox. */
const lastCode = (digits) => {
  const lines = fs.existsSync(OUTBOX) ? fs.readFileSync(OUTBOX, 'utf8').trim().split('\n') : [];
  for (const line of lines.reverse()) {
    const m = JSON.parse(line);
    const code = m.to === `+216${digits}` ? m.body.match(/\b\d{6}\b/)?.[0] : null;
    if (code) return code;
  }
  return null;
};
/** 12,345 DT as a number of millimes. */
const millimes = (s) => Number((plain(s).match(/(\d{1,3}(?: \d{3})*,\d{3}) DT/)?.[1] ?? '').replace(/[ ,]/g, '') || NaN);

async function phone(run, { motion = 'no-preference', ...how } = {}) {
  const { browser, page, errors } = await open(how);
  try {
    await page.emulateMedia({ reducedMotion: motion });
    await addBmw(page);
    const go = async (p, wait = 1400) => {
      await page.goto(APP_URL + p, { waitUntil: 'networkidle' });
      await page.waitForTimeout(wait);
    };
    const says = async (s) => plain(await page.evaluate(() => document.body.innerText)).toLowerCase().includes(s.toLowerCase());
    const text = async (id) => plain(await page.getByTestId(id).last().innerText().catch(() => ''));
    const basket = () => page.evaluate(() => JSON.parse(localStorage.getItem('apa-cart') ?? '{"state":{"items":[]}}').state.items.map((i) => ({ productId: i.productId, qty: i.qty })));
    await run({ page, go, says, text, basket });
    const real = errors.filter((e) => !/ERR_|Failed to load resource|status of (401|404|422|429)/.test(e));
    check(real.length === 0, 'no console error', real.slice(0, 2));
  } catch (e) {
    check(false, `threw: ${String(e).split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
const adds = (page) => page.locator('[aria-label^="Ajouter "][aria-label$=" au panier"]:visible');

const basketBar = () =>
  phone(
    async ({ page, go, text, basket }) => {
      await go('/famille/filtres', 2000);
      await adds(page).first().click();
      await page.waitForTimeout(1100);
      const bar = page.getByTestId('basket-bar');
      const items = await basket();
      const quote = (await json('/api/v1/cart/quote', { method: 'POST', body: JSON.stringify({ items }) }))?.data;
      const first = await text('basket-bar');
      check(items.length === 1 && first.startsWith('1') && quote && Math.round(quote.subtotal * 1000) === millimes(first), 'basket bar: how many, and what the shop says it comes to', { first, subtotal: quote?.subtotal });
      const at = await bar.boundingBox();
      const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tablist"]')].at(-1).getBoundingClientRect().top);
      check(at.x >= 0 && at.x + at.width <= 320 && at.y + at.height <= tabs, 'basket bar: inside a narrow phone, over the tabs and not on them', { at, tabs });
      // The "+" is now how many: one more, and two fewer.
      const counter = page.getByTestId('in-basket').first();
      await counter.getByRole('button', { name: /plus|Ajouter/i }).last().click();
      await page.waitForTimeout(900);
      check((await basket())[0]?.qty === 2 && (await text('basket-bar')).startsWith('2'), 'the "+": another of the same, without leaving the list', await text('basket-bar'));
      await counter.getByRole('button', { name: /moins/i }).first().click();
      await page.waitForTimeout(500);
      await counter.getByRole('button', { name: /retirer|moins/i }).first().click();
      await page.waitForTimeout(1300);
      check((await basket()).length === 0 && (await bar.count()) === 0, 'the "+": the last one taken out takes the bar with it', await basket());
      // Left alone it goes; pressed, it is the way to the basket.
      await adds(page).first().click();
      await page.waitForTimeout(900);
      check((await bar.count()) === 1, 'basket bar: up again');
      await page.waitForTimeout(5600);
      check((await bar.count()) === 0, 'basket bar: left alone, it goes by itself');
      await adds(page).first().click();
      await page.waitForTimeout(900);
      await bar.getByRole('button').first().click();
      await page.waitForTimeout(1400);
      check(new URL(page.url()).pathname === '/panier', 'basket bar: pressed, it opens the basket', page.url());
    },
    { width: 320, height: 640 },
  );

const held = () =>
  phone(async ({ page, go, basket, text }) => {
    // ---- a part held under the finger
    await go('/famille/freinage', 2000);
    // A part says its brand first ("Febi, Disque…"); the families above say only their name.
    const tile = page.locator('[role="button"][aria-label*=", Disque"]:visible').first();
    const name = (await tile.getAttribute('aria-label')).split(', ')[1];
    const box = await tile.boundingBox();
    const hold = async () => {
      await page.mouse.move(box.x + box.width / 2, box.y + 30);
      await page.mouse.down();
      await page.waitForTimeout(520);
      await page.mouse.up();
      await page.waitForTimeout(800);
    };
    await hold();
    const peek = await text('peek');
    check(peek.includes(name) && ['Ajouter au panier', 'Demander à la boutique', 'Partager'].every((s) => peek.includes(s)), 'held: the part comes up, with what can be done with it', peek);
    check(new URL(page.url()).pathname === '/famille/freinage', 'held: and it is not opened', page.url());
    await page.getByTestId('peek').getByRole('button', { name: 'Ajouter au panier' }).click();
    await page.waitForTimeout(1100);
    check((await basket()).length === 1 && (await page.getByTestId('peek').count()) === 0, 'held: added once, and put back', await basket());
    await hold();
    await page.mouse.click(20, 120);
    await page.waitForTimeout(800);
    check((await page.getByTestId('peek').count()) === 0 && (await tile.evaluate((e) => getComputedStyle(e.closest('div')).opacity)) === '1', 'held: a touch beside it puts it back in its place');

    // ---- the search box that is touched is the one that is typed in
    await go('/', 2000);
    const from = await page.getByRole('search').first().boundingBox();
    await page.getByRole('search').first().click();
    await page.waitForTimeout(900);
    const field = page.getByTestId('search-field');
    const to = await field.boundingBox();
    check(from.y > 300 && to.y < 130 && (await field.evaluate((e) => e === document.activeElement)), 'search: the field has gone up to the top, ready to be typed in', { from: from.y, to: to.y });
    await page.keyboard.type('filtre');
    await page.waitForTimeout(1500);
    check((await page.getByTestId('result-row').count()) >= 4, 'search: and what is typed is looked for');

    // ---- the mileage, on the car's own counter
    await go('/garage', 1800);
    await page.getByTestId('garage-mileage').first().click();
    await page.waitForTimeout(900);
    const save = page.getByRole('button', { name: 'Enregistrer' }).last();
    check((await page.getByTestId('ruler').count()) === 0 && (await save.isDisabled()), 'mileage: the first time it is typed, there is nothing to pull from');
    await page.getByTestId('mileage-field').fill('142357');
    await save.click();
    await page.waitForTimeout(1500);
    const kept = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('apa-vehicle-care')).state.byEngine)[0].mileageKm);
    check((await kept()) === 142357, 'mileage: kept to the kilometre', await kept());
    await page.getByTestId('garage-mileage').first().click();
    await page.waitForTimeout(1000);
    check(await save.isDisabled(), 'mileage: nothing to save until it has changed');
    const ruler = await page.getByTestId('ruler').boundingBox();
    await page.mouse.move(300, ruler.y + 30);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(300 - i * 12, ruler.y + 30, { steps: 1 });
    await page.waitForTimeout(200);
    await page.mouse.up();
    await page.waitForTimeout(1600);
    await save.click();
    await page.waitForTimeout(1200);
    const pulled = await kept();
    check(pulled > 142357 && pulled % 100 === 0 && pulled < 160000, 'mileage: the rule pulled to the left goes on from the last reading, and stops on a mark', pulled);
  });

const signIn = () =>
  phone(
    async ({ page, go, says }) => {
      const digits = `9${String(Date.now()).slice(-7)}`;
      const wait = (s, timeout = 9000) => page.getByText(s).first().waitFor({ timeout }).then(() => true, () => false);
      await go('/compte/connexion', 2500);
      const number = page.getByTestId('phone-number');
      await number.fill('');
      await number.pressSequentially(digits, { delay: 25 });
      check((await number.inputValue()) === `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`, 'sign-in: the number falls into its groups as it is typed', await number.inputValue());
      await page.getByTestId('phone-send').click();
      await wait('Code envoyé au');
      await page.waitForTimeout(500);
      const code = page.getByTestId('phone-code');
      check(await code.evaluate((e) => e === document.activeElement), 'code: ready to be typed, with nothing to touch first');
      const right = lastCode(digits);
      await page.keyboard.type(right === '000000' ? '111111' : '000000', { delay: 40 });
      check(await wait('Ce n’est pas le bon code'), 'code: the sixth figure is the button; a wrong one is refused');
      check((await code.inputValue()) === '', 'code: and leaves the boxes, for the next');
      // Typed on at once, while the refused figures are still going.
      await page.keyboard.type(right, { delay: 40 });
      check(await wait('Quel est votre nom'), 'code: the right one goes on by itself');
      await page.getByLabel('Nom et prénom', { exact: true }).fill('Mouna Essai');
      await page.getByRole('button', { name: 'Créer mon compte' }).click();
      check(await wait('Bienvenue, Mouna'), 'sign-in: welcomed by name');
      await page.waitForTimeout(2200);

      // ---- the checkout: an order leaves once, as a tick
      await go('/famille/filtres', 1800);
      await adds(page).first().click();
      await page.waitForTimeout(900);
      await page.route('**/api/v1/settings/public*', async (route) => {
        const answer = await route.fetch();
        const body = await answer.json();
        body.data.pickup = { address: '12 avenue Habib Bourguiba, Ariana', hours: 'Lun–Sam · 8h30–18h30' };
        await route.fulfill({ response: answer, json: body });
      });
      await go('/commande/livraison', 2200);
      const order = page.getByTestId('checkout-order');
      check((await order.getAttribute('aria-expanded')) === 'false' && !(await says('1 ×')), 'checkout: what is bought is one line');
      await order.click();
      await page.waitForTimeout(700);
      check(await says('1 ×'), 'checkout: opened, its parts and their prices');
      const home = page.getByTestId('way-home');
      const shop = page.getByTestId('way-shop');
      check((await home.getAttribute('aria-checked')) === 'true' && !(await says('Lun–Sam')), 'checkout: of two ways, the chosen one says its when, and the other its name and price');
      const small = (await shop.boundingBox()).height;
      await shop.click();
      await page.waitForTimeout(900);
      check((await shop.getAttribute('aria-checked')) === 'true' && (await shop.boundingBox()).height > small + 5 && (await says('12 avenue Habib Bourguiba')), 'checkout: collected in store, that one grows, and the shop is the address', { small, now: (await shop.boundingBox()).height });
      await home.click();
      await page.waitForTimeout(900);
      await fillCheckout(page, { name: 'Mouna Essai', phone: digits, address: '7 rue des Jasmins' });
      await page.waitForTimeout(1500);
      let sent = 0;
      await page.route('**/api/v1/orders', async (route) => {
        if (route.request().method() === 'POST') sent++;
        await new Promise((r) => setTimeout(r, 700));
        await route.continue();
      });
      const place = page.getByRole('button', { name: /^Commander · / });
      const where = await place.boundingBox();
      await place.click();
      await page.waitForTimeout(450);
      // Again, on the disc the button has become.
      await page.mouse.click(where.x + where.width / 2, where.y + where.height / 2);
      check((await page.getByTestId('go-waiting').count()) === 1 && (await place.isDisabled()), 'order: the button is its own wait, and cannot be pressed twice');
      const moment = await page.getByTestId('order-moment').waitFor({ timeout: 6000 }).then(() => true, () => false);
      check(moment && sent === 1, 'order: one was sent, and the tick comes once the shop has it', sent);
      await page.waitForURL(/commande\/confirmation/, { timeout: 8000 });
      check(await wait('Merci Mouna'), 'order: the ticket is under it');
      await page.waitForTimeout(1800);
      check((await page.getByTestId('order-moment').count()) === 0 && (await page.evaluate(() => JSON.parse(localStorage.getItem('apa-cart')).state.items.length)) === 0, 'order: nothing is left over the ticket, nor in the basket');
      const ref = plain(await page.getByTestId('done-ref').innerText()).match(/CMD-\d+/)?.[0];

      // ---- where it is: a picture that moves for one state only
      await go(`/suivi/${ref}`, 2200);
      check((await page.getByTestId('order-scene').count()) === 1 && (await page.getByTestId('order-scene-rolling').count()) === 0, 'tracking: an order still in the shop has nothing on the road');
      const steps = page.getByTestId('track-steps');
      check(!(await says('Préparée')), 'tracking: the steps are one line');
      await steps.click();
      await page.waitForTimeout(700);
      check(await says('Préparée'), 'tracking: and all of them when asked');
      const staff = { authorization: `Bearer ${(await json('/api/v1/admin/session', { method: 'POST', body: JSON.stringify(STAFF) })).data.token}` };
      const id = (await json(`/api/v1/admin/orders?q=${ref}`, { headers: staff })).data.orders[0].id;
      const move = (status) => json(`/api/v1/admin/orders/${id}/status`, { method: 'POST', headers: staff, body: JSON.stringify({ status }) });
      for (const s of ['CONFIRMED', 'PREPARED', 'SHIPPED']) await move(s);
      await go(`/suivi/${ref}`, 2200);
      check((await page.getByTestId('order-scene-rolling').count()) === 1, 'tracking: marked shipped by the shop, the van rolls');
      await move('DELIVERED');
      await go(`/suivi/${ref}`, 2200);
      check((await page.getByTestId('order-scene-rolling').count()) === 0, 'tracking: delivered, it has stopped');
      check(!(await page.getByLabel('Un mot pour la boutique (facultatif)').isVisible().catch(() => false)), 'rating: five stars, and nothing to fill in');
      await page.getByRole('radio', { name: '5 sur 5' }).click();
      await page.waitForTimeout(900);
      check(await page.getByLabel('Un mot pour la boutique (facultatif)').isVisible(), 'rating: a mark given, the words come if there are any');

      // ---- finding it again: two numbers, and the letters are already there
      await go('/compte/retrouver', 1500);
      await page.getByTestId('find-ref').fill(ref);
      check((await page.getByTestId('find-ref').inputValue()) === ref.replace('CMD-', ''), 'lookup: a number pasted whole keeps its figures', await page.getByTestId('find-ref').inputValue());
      await page.getByTestId('find-phone').fill(digits);
      await page.getByRole('button', { name: 'Retrouver' }).click();
      await page.waitForURL(new RegExp(`/suivi/${ref}`), { timeout: 8000 });
      check(true, 'lookup: and finds the order');
    },
    { width: 390 },
  );

const calm = async () => {
  const account = await testAccount('Calme Essai');
  await phone(
    async ({ page, go, says, text, basket }) => {
      await go('/famille/filtres', 1800);
      await adds(page).first().click();
      await page.waitForTimeout(900);
      check((await text('basket-bar')).startsWith('1') && (await basket()).length === 1, 'less motion: the basket comes up all the same');
      await go('/commande/livraison', 2200);
      await fillCheckout(page, { name: 'Calme Essai', phone: '22334455', address: '9 rue du Calme' });
      await page.waitForTimeout(1200);
      await page.getByRole('button', { name: /^Commander · / }).click();
      await page.waitForURL(/commande\/confirmation/, { timeout: 10_000 });
      check((await page.getByTestId('order-moment').count()) === 0, 'less motion: straight to the ticket');
      await page.waitForTimeout(700);
      check((await says('Merci Calme')) && (await says('Et maintenant ?')), 'less motion: which is there, whole');
      await go('/pieces-compatibles', 2200);
      await scrollTo(page, 400);
      check((await says('pièces confirmées')) && !(await says('Incompatible')), 'the parts that fit: how many, said once at the top');
    },
    { motion: 'reduce', token: account.token },
  );
};

// ONLY=held runs one of them after a fix. Two phones at a time: the shop's own limit on one address.
const all = { basket: basketBar, held, signin: signIn, calm };
const wanted = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(all);
await Promise.all(wanted.map((name) => all[name]()));
console.log(failures ? `\n${failures} check(s) failed` : '\nevery check passed');
process.exit(failures ? 1 : 0);
