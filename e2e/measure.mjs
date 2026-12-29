import { APP_URL, addBmw, open } from './lib/drive.mjs';
// What a customer waits for and sees, on an ordinary 4G: 120 ms away, 4 Mb/s.
const { browser, page } = await open({});
await addBmw(page);
const cdp = await page.context().newCDPSession(page);
const slow = () => cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: 500_000, uploadThroughput: 200_000 });
const out = {};
const visible = async () => page.evaluate(() => [...document.querySelectorAll('[aria-label*="Ajouter"]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 30 && r.width < 60 && r.top > 0 && r.bottom < 752).length);
// Parts whole on the first screen of a search and of a family.
await page.goto(`${APP_URL}/recherche?q=filtre`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
out.partsSeenInSearch = await visible();
await page.goto(`${APP_URL}/famille/freinage`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
out.partsSeenInFamily = await visible();
// From the tap on a part to its price on its page.
await slow();
const times = [];
for (const i of [0, 1, 2]) {
  await page.goto(`${APP_URL}/famille/filtres`, { waitUntil: 'networkidle' }); await page.waitForTimeout(900);
  const card = page.getByRole('button', { name: /Filtre à/ }).filter({ hasNotText: /^$/ });
  const boxes = await card.evaluateAll((els) => els.map((e) => ({ r: e.getBoundingClientRect(), l: e.getAttribute('aria-label') })).filter((x) => x.r.height > 150).map((x) => ({ x: x.r.x + 60, y: x.r.y + 60, l: x.l })));
  const at = boxes[i];
  await page.mouse.move(at.x, Math.min(at.y, 700));
  const t0 = Date.now();
  await page.mouse.click(at.x, Math.min(at.y, 700));
  await page.waitForFunction(() => location.pathname.startsWith('/produit') && [...document.querySelectorAll('div')].some((d) => d.childElementCount === 0 && /DT/.test(d.textContent) && parseFloat(getComputedStyle(d).fontSize) > 24 && d.getBoundingClientRect().height > 0 && d.getBoundingClientRect().top < 844), null, { polling: 16, timeout: 15000 });
  times.push(Date.now() - t0);
}
out.productPriceMs = times;
// Back to a family already seen, a minute later.
await page.goto(`${APP_URL}/catalogue`, { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
console.log(JSON.stringify(out));
await browser.close();
