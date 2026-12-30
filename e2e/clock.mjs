import { APP_URL, addBmw, open, testAccount } from './lib/drive.mjs';
import { shopperRoutes } from './lib/routes.mjs';

/**
 * The room under the clock. A browser has no notch, so a page that forgot it
 * looked right in every other suite, and on the owner's iPhone "Mon garage"
 * stood under the time (December 30, 2026). Here the browser is given an
 * iPhone's insets, and every screen a shopper can open is looked at as it
 * opens: no word and no button may start above the clock's foot.
 *
 * ONLY=/garage,/panier looks at a few of them; SHOTS=folder keeps what failed.
 */
const TOP = Number(process.env.TOP ?? 59);
const LANES = Number(process.env.LANES ?? 3);
const only = process.env.ONLY?.split(',');
const { routes } = await shopperRoutes();
const mine = ['/compte/profil', '/compte/securite', '/compte/supprimer', '/compte/commandes', '/compte/adresses'];
const list = [...routes.map((route) => ({ route })), ...mine.map((route) => ({ route, signedIn: true }))].filter((r) => !only || only.includes(r.route));
const account = list.some((r) => r.signedIn) ? await testAccount('Heure Essai') : null;

/** What can be seen and read, or pressed, above the clock's foot. */
const under = (page) =>
  page.evaluate((top) => {
    const out = [];
    for (const el of document.querySelectorAll('*')) {
      const words = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!words && el.getAttribute('role') !== 'button') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 2 || r.top >= top - 1) continue;
      const x = Math.min(window.innerWidth - 2, Math.max(1, (r.left + r.right) / 2));
      const y = (Math.max(r.top, 0) + Math.min(r.bottom, window.innerHeight)) / 2;
      const hit = document.elementFromPoint(x, y);
      // Under another screen: every tab stays mounted.
      if (!hit || !(el.contains(hit) || hit.contains(el))) continue;
      let seen = 1;
      for (let n = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.visibility === 'hidden') seen = 0;
        seen *= Number(cs.opacity);
      }
      if (seen > 0.1) out.push({ says: (el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 32), top: Math.round(r.top) });
    }
    return out;
  }, TOP);

let failures = 0;
let looked = 0;
const lane = async (work) => {
  if (!work.length) return;
  const { browser, page } = await open({ width: 393, height: 852, token: work[0].signedIn ? account.token : null });
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: TOP, bottom: 34 } });
    await addBmw(page);
    for (const { route } of work) {
      await page.goto(APP_URL + route, { waitUntil: 'networkidle', timeout: 60_000 }).catch(() => {});
      await page.waitForTimeout(1200);
      const found = await under(page);
      looked += 1;
      if (found.length) {
        failures += 1;
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${route.replace(/\W+/g, '_')}.png` });
      }
      console.log(`${found.length ? 'FAIL ' : 'ok   '} ${route}${found.length ? ` ${JSON.stringify(found.slice(0, 3))}` : ''}`);
    }
  } catch (e) {
    failures += 1;
    console.log(`FAIL  threw ${String(e).split('\n')[0]}`);
  } finally {
    await browser.close();
  }
};
const guest = list.filter((r) => !r.signedIn);
await Promise.all([lane(list.filter((r) => r.signedIn)), ...Array.from({ length: LANES - 1 }, (_, i) => lane(guest.filter((_, j) => j % (LANES - 1) === i)))]);
if (looked !== list.length) failures += 1;
console.log(failures ? `\n${failures} screen(s) under the clock` : `\n${looked} screens leave the clock its room`);
process.exit(failures ? 1 : 0);
