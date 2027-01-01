import { chromium } from 'playwright';

import { APP_URL, CHROMIUM } from './lib/drive.mjs';

/**
 * The launch screen (components/preloader), as a person sees it.
 *
 * Every other suite runs with `navigator.webdriver` set, which skips the
 * launch screen so they can get on with the app. This one turns the flag off
 * before the first script runs, then checks: the launch screen is up on the
 * first frames, on the shop's navy (black by night, `THEME=dark`), with the
 * name where the native splash puts it and the red stroke drawn in under it;
 * it leaves by itself — never as a flash, never after its cap — and its name
 * ends exactly on the home's own logo, where the two change places without a
 * pixel moving. Opened on a page that has no logo, its dark goes up out of
 * the screen. And with reduced motion asked for, the stroke is simply there,
 * nothing moves, and the screen still comes and goes.
 */
const SHOTS = process.env.SHOTS ?? '/tmp/apa-launch';
const MIN_MS = 900;
// The cap, plus the page coming in, plus a browser's slack.
const MAX_MS = 2600 + 1200 + 1100;
/** Where the ink of the stroke starts and ends in the picture, in points (components/preloader). */
const INK = { from: 72, to: 283 };

let failures = 0;
const check = (cond, what, detail) => {
  if (!cond) failures++;
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`);
};

async function launch({ reducedMotion = 'no-preference' } = {}) {
  const browser = await chromium.launch({ executablePath: CHROMIUM });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    colorScheme: process.env.THEME === 'dark' ? 'dark' : 'light',
    reducedMotion,
  });
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
    try {
      localStorage.setItem('apa-onboarding', JSON.stringify({ state: { done: true }, version: 0 }));
    } catch {}
    // Timed in the page, from the frame it appears to the frame it goes: a
    // clock in the test would start whenever the test got round to looking.
    const seen = { shownAt: null, goneAt: null };
    window.__launch = seen;
    new MutationObserver(() => {
      const on = Boolean(document.querySelector('[data-testid="preloader"]'));
      if (on && seen.shownAt === null) seen.shownAt = performance.now();
      if (!on && seen.shownAt !== null && seen.goneAt === null) seen.goneAt = performance.now();
    }).observe(document, { childList: true, subtree: true });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  return { browser, page, errors };
}

// ---- the launch, with motion
{
  const { browser, page, errors } = await launch();
  try {
    // Warm the bundle first: the first load of a dev bundle takes as long as
    // Metro takes, which says nothing about the launch screen.
    await page.goto(APP_URL, { waitUntil: 'networkidle', timeout: 120_000 });
    await page.waitForTimeout(4000);
    errors.length = 0;

    await page.goto(APP_URL, { waitUntil: 'commit' });
    await page.waitForSelector('[data-testid="preloader"]', { timeout: 30_000 });
    check(true, 'the launch screen is up on the first frames');

    // How much of the stroke is showing, 0 to 1: how far the window it is behind has slid off it.
    const drawn = () =>
      page.evaluate(({ from, to }) => {
        const window = document.querySelector('[data-testid="preloader-swoosh"]');
        const name = document.querySelector('[data-testid="preloader-name"]');
        if (!window || !name) return null;
        // In the picture's own points: on its way out the whole name is drawn smaller.
        const k = name.getBoundingClientRect().width / 360;
        const edge = (window.getBoundingClientRect().right - name.getBoundingClientRect().left) / k;
        return Math.round(Math.min(1, Math.max(0, (edge - from) / (to - from))) * 100) / 100;
      }, INK);
    const early = await drawn();

    const look = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="preloader"]');
      const imgs = root?.querySelectorAll('img') ?? [];
      const img = imgs[imgs.length - 1];
      const r = img?.getBoundingClientRect();
      const ground = root?.querySelector('[data-testid="preloader-ground"]');
      return {
        background: ground ? getComputedStyle(ground).backgroundColor : null,
        cover: root ? root.getBoundingClientRect().width === innerWidth && root.getBoundingClientRect().height === innerHeight : false,
        picture: r ? { w: Math.round(r.width), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) } : null,
        role: root?.getAttribute('role') ?? null,
      };
    });
    const ground = process.env.THEME === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(8, 22, 51)';
    check(look.background === ground, 'on the same ground as the native splash: the shop’s navy, black by night', look.background);
    check(look.cover, 'it covers the whole screen');
    check(
      look.picture && Math.abs(look.picture.w - 360) <= 2 && Math.abs(look.picture.cx - 195) <= 2 && Math.abs(look.picture.cy - 422) <= 2,
      'the name is 360 wide and centred, where the native splash leaves it',
      look.picture,
    );
    check(look.role === 'progressbar', 'a screen reader hears a progress indicator', look.role);

    // Sampled until the screen goes: it only ever grows, and it completes.
    const samples = [early];
    for (let v = early; v !== null && v < 1; ) {
      await page.waitForTimeout(60);
      v = await drawn();
      if (v !== null) samples.push(v);
      if (samples.length === 4) await page.screenshot({ path: `${SHOTS}-running.png` });
    }
    const grows = samples.every((v, i) => i === 0 || v >= samples[i - 1]);
    check(early !== null && early < 0.9 && grows && samples.at(-1) === 1, 'the light leaves the stroke behind it under the name', samples);

    // Every frame from here: where the name is and how much of the dark is left, and what the page's own logo shows.
    const way = await page.evaluate(
      () =>
        new Promise((done) => {
          const seen = [];
          const look = () => {
            const name = document.querySelector('[data-testid="preloader-name"]');
            if (!name) return done(seen);
            const r = name.getBoundingClientRect();
            const ground = document.querySelector('[data-testid="preloader-ground"]');
            seen.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, name: Number(getComputedStyle(name).opacity), dark: Number(getComputedStyle(ground).opacity) });
            requestAnimationFrame(look);
          };
          look();
        }),
    );
    // Laid on the logo at the top of the home: the same artwork, so the same place and size (lib/logo).
    const logo = await page.evaluate(() => {
      const r = document.querySelector('[role="img"][aria-label="Automotive Pièces Auto"]')?.getBoundingClientRect();
      return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    });
    const k = Math.min(logo.w / 1340, logo.h / 240);
    const spot = { x: logo.x + (logo.w - 1340 * k) / 2 + 826.4 * k, y: logo.y + (logo.h - 240 * k) / 2 + 142.1 * k, w: 1.6728 * 1024 * k };
    const last = way.filter((f) => f.name > 0).at(-1);
    const off = last ? { x: +(last.x - spot.x).toFixed(1), y: +(last.y - spot.y).toFixed(1), w: +(last.w - spot.w).toFixed(1) } : null;
    check(off && Math.abs(off.x) < 1.5 && Math.abs(off.y) < 1.5 && Math.abs(off.w) < 1.5, 'the name ends on the home’s own logo', off);
    check(way.at(-1).name === 0 && way.at(-1).dark === 0, 'and leaves its place to it, the dark gone', way.at(-1));
    const back = way.filter((f, i) => i && f.dark > way[i - 1].dark + 0.001).length;
    check(back === 0, 'the dark only ever opens', back);

    // It goes by itself: not as a flash, not after its cap.
    await page.waitForSelector('[data-testid="preloader"]', { state: 'detached', timeout: MAX_MS + 2000 });
    const { shownAt, goneAt } = await page.evaluate(() => window.__launch);
    const stayed = Math.round(goneAt - shownAt);
    check(stayed >= MIN_MS, `never a flash (${MIN_MS} ms at least)`, stayed);
    check(stayed <= MAX_MS, 'gone within its cap, whatever the network', stayed);

    await page.waitForTimeout(600);
    const home = await page.evaluate(() => document.body.innerText.replace(/\u00a0/g, ' '));
    check(/Rechercher une pièce, une référence/.test(home), 'the home is underneath, ready', home.slice(0, 80));
    await page.screenshot({ path: `${SHOTS}-home.png` });
    check(errors.length === 0, 'no errors on the way in', errors.slice(0, 3));
  } catch (e) {
    check(false, 'launch threw', String(e).split('\n')[0]);
  } finally {
    await browser.close();
  }
}

// ---- on a page with no logo of its own, the dark goes up like a shutter
{
  const { browser, page, errors } = await launch();
  try {
    await page.goto(`${APP_URL}/catalogue`, { waitUntil: 'networkidle', timeout: 120_000 });
    await page.waitForTimeout(3500);
    errors.length = 0;
    await page.goto(`${APP_URL}/catalogue`, { waitUntil: 'commit' });
    await page.waitForSelector('[data-testid="preloader-ground"]', { timeout: 30_000 });
    const edge = await page.evaluate(
      () =>
        new Promise((done) => {
          const seen = [];
          const look = () => {
            const ground = document.querySelector('[data-testid="preloader-ground"]');
            if (!ground) return done(seen);
            seen.push({ bottom: Math.round(ground.getBoundingClientRect().bottom), opacity: Number(getComputedStyle(ground).opacity) });
            requestAnimationFrame(look);
          };
          look();
        }),
    );
    check(edge[0].bottom >= 844 && edge.at(-1).bottom <= 0, 'on another page the dark goes up, all the way out', [edge[0].bottom, edge.at(-1).bottom]);
    check(edge.every((f) => f.opacity === 1), 'and it is never half there');
    check(errors.length === 0, 'no errors on that way in', errors.slice(0, 3));
  } catch (e) {
    check(false, 'the other page threw', String(e).split('\n')[0]);
  } finally {
    await browser.close();
  }
}

// ---- reduced motion: the stroke is simply there, nothing moves, and it still hands over
{
  const { browser, page, errors } = await launch({ reducedMotion: 'reduce' });
  try {
    await page.goto(APP_URL, { waitUntil: 'commit', timeout: 120_000 });
    await page.waitForSelector('[data-testid="preloader"]', { timeout: 60_000 });
    await page.waitForTimeout(150);
    const rest = () =>
      page.evaluate(() => {
        const window = document.querySelector('[data-testid="preloader-swoosh"]')?.getBoundingClientRect();
        const name = document.querySelector('[data-testid="preloader-name"]')?.getBoundingClientRect();
        return window && name ? { shown: Math.round(window.right - name.left), x: Math.round(name.left), y: Math.round(name.top) } : null;
      });
    const first = await rest();
    check(first?.shown >= INK.to, 'reduced motion: the stroke is there from the start, not drawn', first);
    let moved = 0;
    for (let at = first; at; at = await rest()) {
      if (at.x !== first.x || at.y !== first.y) moved++;
      await page.waitForTimeout(40);
    }
    check(moved === 0, 'reduced motion: the name never moves', moved);
    await page.waitForSelector('[data-testid="preloader"]', { state: 'detached', timeout: MAX_MS + 2000 });
    check(true, 'reduced motion: it still leaves');
    check(errors.length === 0, 'reduced motion: no errors', errors.slice(0, 3));
  } catch (e) {
    check(false, 'reduced motion threw', String(e).split('\n')[0]);
  } finally {
    await browser.close();
  }
}

console.log(failures ? `\n${failures} failure(s)` : '\nthe launch screen comes and goes as it should');
process.exit(failures ? 1 : 0);
