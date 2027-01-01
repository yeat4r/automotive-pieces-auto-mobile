import { APP_URL, addBmw, open, testAccount } from './lib/drive.mjs';
import { pushedOut } from './lib/inspect.mjs';

/**
 * Every shopper screen with the phone's text made larger: nothing cut that
 * was whole before, nothing out of its box or pushed out of its row, no word
 * over another. The app
 * reads the browser's own text size as a phone's (src/lib/text-size).
 *
 *   SCALES=1.35,1.8  LOCALES=fr,ar  WIDTH=390  ONLY=/panier,/  SHOTS=dir
 */
const SHOP = process.env.SHOP_URL ?? 'http://localhost:3000';
const SCALES = (process.env.SCALES ?? '1.35,1.8').split(',').map(Number);
const LOCALES = (process.env.LOCALES ?? 'fr').split(',');
const WIDTH = Number(process.env.WIDTH ?? 390);

const engine = (await (await fetch(`${SHOP}/api/v1/vehicles/engines?make=bmw&model=serie-1-e87`)).json()).data[0].id;
const shelf = (await (await fetch(`${SHOP}/api/v1/catalogue/products?inStock=1&engine=${engine}`)).json()).data.products;
const fits = (await (await fetch(`${SHOP}/api/v1/catalogue/products?engine=${engine}&fits=1`)).json()).data.products[0].slug;
const ALL = [
  '/', '/catalogue', '/garage', '/panier', '/compte', '/recherche', '/recherche?q=filtre', '/travaux/vidange', '/famille/freinage', '/marque/bosch', '/panier?vide',
  `/produit/${fits}`, '/pieces-compatibles', '/garage/ajouter', '/garage/ajouter/bmw', '/garage/vin', '/garage/vehicules', `/garage/vehicule/${engine}`,
  '/compte/commandes', '/compte/securite', '/compte/parametres', '/compte/apparence', '/compte/adresses', '/compte/widgets', '/compte/retrouver', '/compte/connexion',
  '/aide', '/garanties', '/commande/livraison', '/demande', '/compte/questions',
];
const ROUTES = process.env.ONLY ? process.env.ONLY.split(',') : ALL;
const cart = shelf.slice(0, 2).map((p) => ({ productId: p.id, slug: p.slug, name: p.name, sku: p.sku, brand: p.brand, familySlug: p.familySlug, imageUrl: p.imageUrl, qty: 1 }));

/** What of each text cannot be read, in the page as it stands. */
const read = (page) =>
  page.evaluate(() => {
    const cut = [];
    const out = [];
    const over = [];
    const leaves = [];
    for (const el of document.querySelectorAll('div[dir],span[dir],input')) {
      // Without the icons, which are letters of a font of their own.
      const text = (el.textContent || el.placeholder || '').replace(/[\ue000-\uf8ff]/g, '').trim();
      const r = el.getBoundingClientRect();
      if (!text || r.width < 1 || r.height < 1 || el.closest('[inert]') || el.closest('[aria-hidden="true"]')) continue;
      const cs = getComputedStyle(el);
      let hidden = cs.visibility === 'hidden';
      for (let up = el; up && up !== document.body && !hidden; up = up.parentElement) hidden = Number(getComputedStyle(up).opacity) < 0.05;
      if (hidden) continue;
      // Half a line at least: Arabic letters reach past their own line without losing one.
      const clamped = cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + (parseFloat(cs.lineHeight) || 20) / 2;
      const one = cs.textOverflow.includes('ellipsis') && el.scrollWidth > el.clientWidth + 1;
      if (clamped || one) cut.push(text.slice(0, 44));
      // Past the edge of what holds it, where that hides the rest.
      for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
        const s = getComputedStyle(up);
        const box = up.getBoundingClientRect();
        if (/auto|scroll/.test(s.overflowX + s.overflowY)) break;
        if (s.overflowY === 'hidden' && (r.bottom > box.bottom + 2 || r.top < box.top - 2) && box.height > 0) { out.push(text.slice(0, 44)); break; }
        if (s.overflowX === 'hidden' && (r.right > box.right + 2 || r.left < box.left - 2) && box.width > 0) { out.push(text.slice(0, 44)); break; }
      }
      if (r.right > innerWidth + 1 || r.left < -1) {
        let n = el.parentElement;
        let slides = false;
        while (n && n !== document.body) { const s = getComputedStyle(n); if (/auto|scroll/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 4) slides = true; n = n.parentElement; }
        if (!slides) out.push(`> ${text.slice(0, 40)}`);
      }
      if (![...el.querySelectorAll('div[dir],span[dir]')].length) leaves.push({ el, text, r });
    }
    // One word over another: two texts of the same page, not one of a bar that floats over it.
    const layer = (el) => { for (let n = el; n; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowY)) return n; return null; };
    for (let i = 0; i < leaves.length; i++) {
      for (let j = i + 1; j < leaves.length; j++) {
        const a = leaves[i];
        const b = leaves[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 4 && h > 5 && layer(a.el) === layer(b.el) && layer(a.el)) over.push(`${a.text.slice(0, 24)} | ${b.text.slice(0, 24)}`);
      }
    }
    return { cut: [...new Set(cut)], out: [...new Set(out)], over: [...new Set(over)] };
  });

let bad = 0;
const account = await testAccount('Nour Essai');
await Promise.all(
  LOCALES.map(async (locale) => {
    const found = {};
    for (const scale of [1, ...SCALES]) {
      const { browser, page } = await open({ width: WIDTH, token: account.token });
      await addBmw(page);
      await page.addInitScript((px) => {
        new MutationObserver((_, me) => { if (document.documentElement) { document.documentElement.style.fontSize = `${px}px`; me.disconnect(); } }).observe(document, { childList: true });
      }, 16 * scale);
      await page.evaluate(([items, l]) => { localStorage.setItem('apa-cart', JSON.stringify({ state: { items }, version: 0 })); localStorage.setItem('apa-locale', l); }, [cart, locale]);
      for (const route of ROUTES) {
        // The basket is full on every page but the one that shows it empty.
        await page.evaluate((items) => localStorage.setItem('apa-cart', JSON.stringify({ state: { items }, version: 0 })), route === '/panier?vide' ? [] : cart);
        await page.goto(APP_URL + route, { waitUntil: 'networkidle' }).catch(() => undefined);
        await page.waitForTimeout(700);
        const now = { ...(await read(page)), pushed: (await pushedOut(page)).map((x) => x.text) };
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${locale}_${scale}_${route.replace(/[^a-z0-9]+/gi, '_')}.png` });
        if (scale === 1) { found[route] = now; continue; }
        // Only what the larger text did: a name the design shortens is shortened at any size.
        const was = found[route] ?? { cut: [], out: [], over: [], pushed: [] };
        const news = Object.fromEntries(['cut', 'out', 'over', 'pushed'].map((k) => [k, now[k].filter((x) => !was[k].includes(x))]));
        const n = Object.values(news).flat().length;
        if (n) bad++;
        console.log(`${n ? 'FAIL ' : 'ok   '} ${locale} ×${scale} ${route}${n ? ` ${JSON.stringify(news)}` : ''}`);
      }
      await browser.close();
    }
  }),
);
console.log(bad ? `\n${bad} screen(s) lose something` : '\nevery text is whole at every size');
process.exit(bad ? 1 : 0);
