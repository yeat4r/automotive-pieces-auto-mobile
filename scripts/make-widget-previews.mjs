/**
 * The pictures Android's widget gallery shows before a widget is placed,
 * taken from the widgets themselves (Compte → Widgets, on the web build).
 *
 *   npx expo start --web --port 8081     then
 *   node scripts/make-widget-previews.mjs
 *
 * An example, so it names nobody's car, order or date.
 */
import { chromium } from 'playwright';

const APP = process.env.APP_URL ?? 'http://localhost:8081';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const context = await browser.newContext({ viewport: { width: 392, height: 900 }, deviceScaleFactor: 2, locale: 'fr-FR' });
const iso = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
await context.addInitScript(
  ([inspection, insurance]) => {
    const put = (key, state) => localStorage.setItem(key, JSON.stringify({ state, version: 0 }));
    put('apa-onboarding', { done: true });
    localStorage.setItem('apa-locale', 'fr');
    const car = { makeId: 'x', makeName: 'Mon', makeSlug: 'x', modelId: 'x', modelName: 'véhicule', modelSlug: 'x', engineId: 'x', engineName: ' ' };
    put('apa-vehicle', { vehicles: [car], active: car });
    put('apa-vehicle-care', { byEngine: { x: { mileageKm: 6300, oilChangeKm: 0, oilIntervalKm: 10000, inspectionDue: inspection, insuranceDue: insurance } } });
  },
  [iso(24), iso(210)],
);
const page = await context.newPage();

for (const [size, name] of [['medium', 'OrderWidget'], ['medium', 'CarWidget'], ['medium', 'QuickWidget'], ['large', 'BoardWidget']]) {
  // Afresh each time: the last one was left alone on nothing.
  await page.goto(`${APP}/compte/widgets`, { waitUntil: 'networkidle' });
  await page.getByTestId(`widget-size-${size}`).click();
  await page.waitForTimeout(900);
  const card = page.getByTestId(`widget-${name}`);
  // Alone on nothing: the picture's corners are the widget's own.
  await card.evaluate((el) => {
    el.style.boxShadow = 'none';
    el.style.background = 'transparent';
    // Nor the wallpaper, nor its neighbours.
    for (let at = el; at.parentElement; at = at.parentElement) {
      for (const other of at.parentElement.children) if (other !== at) other.style.visibility = 'hidden';
      at.parentElement.style.background = 'transparent';
    }
  });
  await card.screenshot({ path: `assets/widgets/${name}.png`, omitBackground: true });
}
await browser.close();
