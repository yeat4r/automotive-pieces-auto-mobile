import { APP_URL, addBmw, open } from './lib/drive.mjs';
import { unreadable } from './lib/contrast.mjs';

/**
 * Day and night.
 *
 *   follows  — left alone, the app is dark when the phone is, and changes
 *              with it while it is open;
 *   chosen   — Compte → Apparence: a choice beats the phone, says itself on
 *              the row, and is still there after the app is closed;
 *   readable — every screen a customer sees, by day and by night: each word
 *              and icon against what is really painted behind it.
 *
 * Any other suite runs at night with `THEME=dark`.
 */
let failures = 0;
const check = (ok, what, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail)}` : ''}`);
};
const hour = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const ground = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function choosing() {
  const { browser, page, errors } = await open({ theme: 'light' });
  check((await hour(page)) === 'light', 'follows a phone set to light', await hour(page));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(400);
  check((await hour(page)) === 'dark', 'turns dark with the phone while it is open', await hour(page));
  const night = await ground(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForTimeout(400);
  check((await ground(page)) !== night, 'and light again with it', await ground(page));

  await page.goto(`${APP_URL}/compte`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const row = page.getByRole('button', { name: /^Apparence, / });
  check((await row.getAttribute('aria-label')) === 'Apparence, Automatique', 'the row says "Automatique" before anything is chosen');
  await row.click();
  await page.waitForTimeout(900);
  const radio = (id) => page.getByTestId(`theme-${id}`);
  check((await radio('auto').getAttribute('aria-checked')) === 'true', 'and so does its screen');
  check(await page.getByText('Suit le réglage de votre téléphone.').isVisible(), 'which says what automatic means');
  await radio('dark').click();
  await page.waitForTimeout(1700);
  check((await hour(page)) === 'dark', '"Sombre" darkens a phone set to light', await hour(page));
  check((await radio('dark').getAttribute('aria-checked')) === 'true', 'and is ticked');
  await page.getByRole('button', { name: 'Retour' }).last().click();
  await page.waitForTimeout(900);
  check(await page.getByRole('button', { name: 'Apparence, Sombre' }).isVisible(), 'back on Compte, the row says so');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  check((await hour(page)) === 'dark', 'it is still dark the next time the app opens', await hour(page));
  await page.goto(`${APP_URL}/compte/apparence`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.emulateMedia({ colorScheme: 'dark' });
  await radio('light').click();
  await page.waitForTimeout(1700);
  check((await hour(page)) === 'light', '"Clair" keeps the day on a phone set to dark', await hour(page));
  await radio('auto').click();
  await page.waitForTimeout(1700);
  check((await hour(page)) === 'dark', '"Automatique" gives it back to the phone', await hour(page));
  check(errors.length === 0, 'no error on the way', errors.slice(0, 3));
  await browser.close();
}

/** Every screen that needs no order and no account, twice. The signed-in ones are in account, returns and after-delivery, which take THEME. */
async function readable(theme) {
  const { browser, page } = await open({ theme });
  await addBmw(page);
  const first = await page.evaluate(async () => {
    const link = performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes('/api/v1/'));
    const list = await fetch(`${new URL(link).origin}/api/v1/catalogue/products?inStock=1`).then((r) => r.json());
    return list.data.products[0].slug;
  });
  const engine = await page.evaluate(() => JSON.parse(localStorage.getItem('apa-vehicle')).state.active.engineId);
  const routes = ['/', '/catalogue', '/garage', '/panier', '/compte', '/famille/filtres', `/produit/${first}`, '/pieces-compatibles', '/recherche', '/recherche?q=filtre', '/marque/bosch', `/garage/vehicule/${engine}`, '/garage/vehicules', '/aide', '/garage/ajouter', '/garage/ajouter/renault?makeName=Renault', '/garage/vin', '/compte/connexion', '/compte/apparence', '/garanties', '/demande', '/trouver', '/compte/retrouver', '/compte/widgets'];
  let measured = 0;
  const poor = [];
  const LANES = 3;
  await Promise.all(
    Array.from({ length: LANES }, async (_, lane) => {
      const p = lane ? await page.context().newPage() : page;
      for (const route of routes.filter((_, i) => i % LANES === lane)) {
        await p.goto(`${APP_URL}${route}`, { waitUntil: 'networkidle' }).catch(() => {});
        await p.waitForTimeout(1300);
        for (let screen = 0; screen < 3; screen++) {
          const found = await unreadable(p);
          measured += found.measured;
          poor.push(...found.poor.map((x) => ({ route, screen, ...x })));
          const more = await p.evaluate(() => {
            const el = [...document.querySelectorAll('div')]
              .filter((d) => !d.closest('[inert]') && d.scrollHeight > d.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(d).overflowY))
              .sort((a, b) => b.clientHeight - a.clientHeight)[0];
            if (!el) return false;
            const from = el.scrollTop;
            el.scrollTop += 600;
            return el.scrollTop > from + 40;
          });
          if (!more) break;
          await p.waitForTimeout(450);
        }
      }
    }),
  );
  check(measured > 600, `${theme}: enough was measured to mean something`, measured);
  check(poor.length === 0, `${theme}: every word and icon reads, on ${routes.length} screens (${measured} measured)`, poor.slice(0, 8));
  await browser.close();
}

await Promise.all([choosing(), readable('light'), readable('dark')]);
console.log(failures ? `\n${failures} failure(s)` : '\nall good');
process.exit(failures ? 1 : 0);
