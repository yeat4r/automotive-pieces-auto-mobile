// Scratch: stills of a scene. node e2e/.still.mjs OUTDIR name:ms[:theme[:locale[:width]]] …
import { APP_URL, addBmw, open, scrollTo } from './lib/drive.mjs';
import { readFileSync } from 'node:fs';
const [OUT, ...list] = process.argv.slice(2);
const acc = JSON.parse(readFileSync('/tmp/claude-0/s/497557029312/scratchpad/openui/account.json', 'utf8'));
const scenes = (await import('/tmp/claude-0/s/497557029312/scratchpad/openui/scenes.mjs')).default;
const one = async (spec) => {
  const [name, ms = '1500', theme = 'light', locale = 'fr-FR', width = '402'] = spec.split(':');
  const s = scenes[name];
  const { browser, page, errors } = await open({ width: Number(width), height: Number(process.env.H ?? 874), token: s.guest ? null : acc.token, theme, locale });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
  const go = async (p, wait = 1500) => { await page.goto(APP_URL + p, { waitUntil: 'networkidle' }); await page.waitForTimeout(wait); };
  if (!s.noCar) await addBmw(page);
  const ctx = { page, go, scrollTo, acc, APP_URL, locale };
  try { await s.before(ctx); await s.act(ctx); await page.waitForTimeout(Number(ms)); } catch (e) { console.log(name, String(e).split('\n')[0]); }
  await page.screenshot({ path: `${OUT}/${name}-${theme}${locale === 'ar-TN' ? '-ar' : ''}${width === '402' ? '' : `-${width}`}.png` });
  const bad = errors.filter((e) => !/favicon|ERR_|404|Download the React DevTools/.test(e));
  if (bad.length) console.log(name, 'errors:', bad.slice(0, 2));
  await browser.close();
};
const queue = [...list];
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
