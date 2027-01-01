import { chromium } from 'playwright';

/**
 * Driving the real app in a real browser.
 *
 * Everything in `e2e/` runs against `npx expo start --web` rather than a
 * component harness, because every layout bug this repo has shipped was
 * invisible to a clean `tsc` and visible in a screenshot: a tab bar that
 * sheared the descenders off its labels, a chip row squeezed to nothing by a
 * sibling claiming flex, a carousel that drifted a gutter per page, an
 * illustration aligned to the left of a right-to-left screen.
 *
 * Web is not a shipping target — the app is iOS and Android — so these
 * checks prove layout, text fitting, touch-target size and direction, not
 * platform behaviour. Where the two genuinely differ it is written down at
 * the point it matters (see `snapType` in checks.mjs).
 */
export const APP_URL = process.env.APP_URL ?? 'http://localhost:8081';
export const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';

/**
 * `firstLaunch: true` opens the app as a phone that has never run it, so the
 * welcome shows. Every other suite starts past it — it would otherwise stand
 * in front of the home screen each suite is there to test.
 */
export async function open({ width = 390, height = 844, locale = 'fr-FR', firstLaunch = false, token = null, theme = process.env.THEME } = {}) {
  const browser = await chromium.launch({ executablePath: CHROMIUM });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: width < 700,
    hasTouch: true,
    locale,
    // The phone's own setting. The app follows it until the customer chooses.
    // `THEME=dark` runs any suite at night.
    colorScheme: theme === 'dark' ? 'dark' : 'light',
  });
  if (!firstLaunch) {
    await context.addInitScript(() => {
      try {
        if (!localStorage.getItem('apa-onboarding')) {
          localStorage.setItem('apa-onboarding', JSON.stringify({ state: { done: true }, version: 0 }));
        }
      } catch {}
    });
  }
  if (token) {
    // Signed in from the first frame: the session where the web build keeps it (store/storage `secrets`).
    await context.addInitScript((t) => {
      try {
        if (!localStorage.getItem('apa-account.session')) localStorage.setItem('apa-account.session', t);
      } catch {}
    }, token);
  }
  // In a browser the words of a row give way to what stands beside them. On a phone they keep their width, up to the row's own, unless they are
  // told to shrink (`flexShrink: 1`), and push the rest out. Laid out here as on a phone, or a suite sees a row whole that is not.
  await context.addInitScript(() => {
    const tell = () => { const rule = document.createElement('style'); rule.textContent = ':where(div[dir],span[dir]){flex-shrink:0;max-width:100%}'; document.head.append(rule); };
    if (document.head) tell();
    else new MutationObserver((_, me) => { if (document.head) { me.disconnect(); tell(); } }).observe(document, { childList: true, subtree: true });
  });
  // The map's streets are drawn here: a suite asks nothing of OpenStreetMap's own servers, and does not fail where they cannot be reached.
  await context.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#f2efe9"/><path d="M0 96H256M160 0V256" stroke="#fff" stroke-width="14"/></svg>' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  await page.goto(APP_URL, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForTimeout(3500);
  return { browser, page, errors };
}

/**
 * Click the copy of this text that the customer can actually reach.
 *
 * expo-router's tab navigator keeps every tab mounted, so "Voir les pièces
 * compatibles" exists on the home screen and in the garage at the same time
 * and only one of them is on top. Playwright's `:visible` passes for both —
 * they both have a box — so `getByText().first()` clicks whichever is first
 * in the DOM and times out when that one is underneath another screen. That
 * cost an afternoon once.
 *
 * So this hit-tests: for each candidate, ask the document what is at its
 * centre and accept it only when the answer is that node or something inside
 * it. Then click the point rather than the element, which is also what a
 * thumb does.
 *
 * Candidates are tried innermost first. With `exact: false` every ancestor of
 * the label also "contains" the text — the app's root <div> contains all of
 * it — and walking in document order picked the root, passed the hit test
 * (whatever is at the screen's centre is inside the root) and clicked the
 * middle of the screen. "Passer la commande" then silently did nothing, and
 * it looked like the app's bug until a role-based click proved otherwise.
 *
 * A no-break space (i18n/typeset puts one before « ? » and « : ») reads as a
 * space here, and in every suite's own `says`.
 */
export async function tap(page, text, { exact = true, timeout = 15_000, settle = 1100 } = {}) {
  const deadline = Date.now() + timeout;
  let scrolled = false;
  for (;;) {
    const point = await page.evaluate(
      ({ txt, exact }) => {
        for (const el of [...document.querySelectorAll('div,span,button')].reverse()) {
          const own = (el.textContent || '').replace(/\u00a0/g, ' ').trim();
          if (exact ? own !== txt : !own.includes(txt)) continue;
          if (el.children.length > 1) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) continue;
          if (r.y < 0 || r.y > window.innerHeight) continue;
          const x = r.x + r.width / 2, y = r.y + r.height / 2;
          const top = document.elementFromPoint(x, y);
          if (top && (top === el || el.contains(top))) return { x, y };
        }
        return null;
      },
      { txt: text, exact },
    );
    if (point) {
      await page.mouse.click(point.x, point.y);
      await page.waitForTimeout(settle);
      return;
    }
    // Not on screen: scroll it there, as a thumb would, and look again. The
    // home screen's choices sit below its photograph, so on a short or wide
    // phone they start under the fold.
    if (!scrolled) {
      scrolled = await reveal(page, text, exact);
      if (scrolled) continue;
    }
    if (Date.now() > deadline) throw new Error(`nothing hittable reads "${text}"`);
    await page.waitForTimeout(250);
  }
}

/**
 * Scroll the innermost visible element reading `text` to the middle of the
 * screen. True when it found one to scroll. Screens kept mounted behind the
 * current one are skipped: their elements have no rendered box.
 */
export async function reveal(page, text, exact = true) {
  const done = await page.evaluate(
    ({ txt, exact }) => {
      for (const el of [...document.querySelectorAll('div,span,button,[aria-label]')].reverse()) {
        const plain = (words) => (words || '').replace(/\u00a0/g, ' ').trim();
        const label = plain(el.getAttribute('aria-label'));
        const own = label === txt ? txt : plain(el.textContent);
        if (exact ? own !== txt : !own.includes(txt)) continue;
        if (el.children.length > 1 && label !== txt) continue;
        if (el.checkVisibility && !el.checkVisibility()) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        return true;
      }
      return false;
    },
    { txt: text, exact },
  );
  if (done) await page.waitForTimeout(700);
  return done;
}

/** The same, by accessibility label — for controls whose face is an icon. */
export async function tapLabel(page, label, { timeout = 15_000, settle = 1100 } = {}) {
  const deadline = Date.now() + timeout;
  let scrolled = false;
  for (;;) {
    const point = await page.evaluate((lab) => {
      for (const el of document.querySelectorAll('[aria-label]')) {
        if (!el.getAttribute('aria-label').replace(/\u00a0/g, ' ').includes(lab)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.y < 0 || r.y > window.innerHeight) continue;
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const top = document.elementFromPoint(x, y);
        if (top && (top === el || el.contains(top))) return { x, y };
      }
      return null;
    }, label);
    if (point) {
      await page.mouse.click(point.x, point.y);
      await page.waitForTimeout(settle);
      return;
    }
    if (Date.now() > deadline) throw new Error(`nothing hittable is labelled "${label}"`);
    // Further down the page, or under the tab bar: brought to the middle, as a customer would scroll to it.
    if (!scrolled) {
      scrolled = true;
      await page.evaluate((lab) => {
        const el = [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label').replace(/\u00a0/g, ' ').includes(lab) && !e.closest('[inert]') && e.getBoundingClientRect().width > 2);
        el?.scrollIntoView({ block: 'center', inline: 'nearest' });
      }, label);
    }
    await page.waitForTimeout(250);
  }
}

/**
 * Move the app's own scroll view.
 *
 * `window.scrollTo` does nothing here: the page does not scroll, a React
 * Native ScrollView inside it does. And there are several — the tab
 * navigator keeps every tab mounted — so "the tallest one" was the hidden
 * home screen while the customer was looking at Compte. This moves the
 * scroller that is actually on top: the one the document says is at its own
 * centre. Then it fires the scroll event the animation worklets listen to.
 */
export async function scrollTo(page, top) {
  await page.evaluate((y) => {
    const scrollers = [...document.querySelectorAll('div')].filter((d) => {
      const s = getComputedStyle(d);
      if (!((s.overflowY === 'auto' || s.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 20)) return false;
      const r = d.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(r.height / 2, window.innerHeight / 2));
      return !!hit && d.contains(hit);
    });
    scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight);
    const el = scrollers[0];
    if (!el) return;
    el.scrollTop = y === 'bottom' ? el.scrollHeight : y;
    el.dispatchEvent(new Event('scroll', { bubbles: true }));
  }, top);
  await page.waitForTimeout(800);
}

/** Put one car in the garage, through the picker the customer uses. */
export async function addBmw(page) {
  await page.goto(`${APP_URL}/garage/ajouter`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await tap(page, 'BMW');
  await tap(page, 'Série 1 (E87)');
  await page.waitForTimeout(500);
  await tap(page, '116i');
  // Saved, the car lands on the garage, where the suites expect to stand.
  await page.waitForTimeout(1600);
}

/**
 * One customer account for a suite's orders, made through the shop's API.
 *
 * Ordering takes an account (store/account), so a suite that places an
 * order opens its phone with `open({ token })`. One account per run, shared
 * by every phone in it: the shop allows a handful of sign-ups an hour from
 * one address, and the suites are not what that limit is for.
 */
let suiteAccount = null;
export async function testAccount(name = 'Client Essai') {
  if (suiteAccount) return suiteAccount;
  const shop = process.env.SHOP_URL ?? 'http://localhost:3000';
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemple.tn`;
  const res = await fetch(`${shop}/api/v1/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, email, phone: '20111222', password: 'Piston-bleu-42' }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.data?.token) throw new Error(`test account: sign-up refused (${res.status} ${JSON.stringify(body)})`);
  suiteAccount = { token: body.data.token, email, name };
  return suiteAccount;
}

/**
 * Checkout is one page (app/commande/livraison): the contact and address
 * rows each open a sheet. Fills both; the caller presses "Commander · total".
 */
export async function fillCheckout(page, { name, phone, address }) {
  await page.getByTestId('checkout-contact').click();
  await page.waitForTimeout(700);
  await page.getByLabel('Nom et prénom', { exact: true }).fill(name);
  await page.getByLabel('Téléphone', { exact: true }).fill(phone);
  await tap(page, 'Valider');
  await page.getByTestId('checkout-address').click();
  await page.waitForTimeout(700);
  // An account with addresses opens on them first; this one is typed afresh.
  if (await page.getByTestId('saved-addresses').isVisible().catch(() => false)) await tap(page, 'Nouvelle adresse');
  await tapLabel(page, 'Gouvernorat');
  await tap(page, 'Ariana');
  // Greater Tunis and Nabeul ask for the delegation (lib/delegations).
  await tapLabel(page, 'Délégation');
  await tap(page, 'La Soukra');
  await page.getByLabel('Adresse', { exact: true }).fill(address);
  await tap(page, 'Valider');
  await page.waitForTimeout(1500);
}
