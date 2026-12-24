// Scratch: contrast over every route. usage: THEME=dark node .contrast-scan.mjs [guest]
import { APP_URL, addBmw, open } from './lib/drive.mjs';
import { unreadable } from './lib/contrast.mjs';
import { readFileSync } from 'node:fs';
const acc = JSON.parse(readFileSync('/tmp/claude-0/s/497557029312/scratchpad/account.json', 'utf8'));
const theme = process.env.THEME ?? 'light';
const { browser, page } = await open({ token: acc.token });
await addBmw(page);
const engine = await page.evaluate(() => JSON.parse(localStorage.getItem('apa-vehicle')).state.active.engineId);
const routes = ['/', '/catalogue', '/garage', '/panier', '/compte', '/famille/filtres', `/produit/${acc.slugs[1]}`, `/produit/${acc.slugs[0]}`, '/pieces-compatibles', '/recherche', '/recherche?q=filtre', '/marque/bosch', '/compte/commandes', `/suivi/${acc.refs[1]}`, `/suivi/${acc.refs[0]}`, `/garage/vehicule/${engine}`, '/garage/vehicules', '/aide', '/garage/ajouter', '/garage/ajouter/renault?makeName=Renault', '/garage/vin', '/compte/profil', '/compte/parametres', '/compte/widgets', '/compte/questions', '/compte/adresses', '/compte/securite', '/garanties', '/demande', '/trouver', `/retour/${acc.refs[0]}`, `/commande/confirmation/${acc.refs[1]}`, '/compte/connexion', '/compte/supprimer'];
let n = 0;
const lanes = 4;
await Promise.all(Array.from({ length: lanes }, async (_, k) => {
  const p = k ? await page.context().newPage() : page;
  for (const r of routes.filter((_, i) => i % lanes === k)) {
    await p.goto(`${APP_URL}${r}`, { waitUntil: 'networkidle' }).catch(() => {});
    await p.waitForTimeout(1500);
    for (let s = 0; s < 4; s++) {
      const { measured, poor } = await unreadable(p);
      n += measured;
      for (const x of poor) console.log(theme, r, s, JSON.stringify(x));
      const moved = await p.evaluate(() => { const el = [...document.querySelectorAll('div')].filter((d) => !d.closest('[inert]') && d.scrollHeight > d.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(d).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0]; if (!el) return false; const y = el.scrollTop; el.scrollTop += 560; return el.scrollTop > y + 40; });
      if (!moved) break;
      await p.waitForTimeout(500);
    }
  }
}));
console.log(theme, 'measured', n);
await browser.close();
