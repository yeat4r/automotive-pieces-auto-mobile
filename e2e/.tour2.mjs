// Scratch: the journeys' screens. node e2e/.tour2.mjs OUT light|dark fr-FR|ar-TN
import { APP_URL, addBmw, open, scrollTo } from './lib/drive.mjs';
import { readFileSync } from 'node:fs';
const [OUT, THEME = 'light', LOCALE = 'fr-FR'] = process.argv.slice(2);
const acc = JSON.parse(readFileSync('/tmp/claude-0/s/497557029312/scratchpad/openui/account.json', 'utf8'));
const safe = async (p) => { const c = await p.context().newCDPSession(p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } }); };
const size = { width: 402, height: 874, theme: THEME, locale: LOCALE };
const name = (n) => `${OUT}/${n}-${THEME}${LOCALE === 'ar-TN' ? '-ar' : ''}.png`;
const guest = async () => {
  const { browser, page } = await open({ ...size, firstLaunch: true }); await safe(page);
  await page.goto(`${APP_URL}/`, { waitUntil: 'networkidle' }); await page.waitForTimeout(3500); await page.screenshot({ path: name('bienvenue') });
  await page.goto(`${APP_URL}/compte/connexion`, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000); await page.screenshot({ path: name('connexion') });
  await page.getByTestId('auth-method-email').click().catch(() => {}); await page.waitForTimeout(900); await page.screenshot({ path: name('connexion-mail') });
  await page.goto(`${APP_URL}/compte`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500); await page.screenshot({ path: name('compte-invite') });
  await browser.close();
};
const buyer = async () => {
  const { browser, page } = await open({ ...size, token: acc.token }); await safe(page); await addBmw(page);
  const go = async (u, ms = 1600) => { await page.goto(`${APP_URL}${u}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(ms); };
  for (const slug of [acc.slugs[1], acc.slugs[3]]) { await go(`/produit/${slug}`, 1200); await page.getByText(LOCALE === 'ar-TN' ? 'أضف إلى السلة' : 'Ajouter au panier').first().click(); await page.waitForTimeout(700); }
  await page.screenshot({ path: name('ajoute') });
  await go('/panier', 2200); await page.screenshot({ path: name('panier') });
  await go('/commande/livraison', 2200); await page.screenshot({ path: name('commande') });
  await scrollTo(page, 600); await page.waitForTimeout(500); await page.screenshot({ path: name('commande2') });
  await go('/famille/filtres', 1200); await page.getByRole('button', { name: /^Ajouter|Ajouter .* au panier/ }).first().click().catch((e) => console.log(String(e).split('\n')[0])); await page.waitForTimeout(900); await page.screenshot({ path: name('toast') });
  await browser.close();
};
await Promise.all([guest(), buyer()].map((p) => p.catch((e) => console.log(String(e).split('\n')[0]))));
