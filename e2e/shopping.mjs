import { APP_URL, addBmw, open, scrollTo } from './lib/drive.mjs';

/**
 * Finding a part, weighing it and changing one's mind: the ways in (a job, a
 * search, a search inside a family), the page that opens on what the list
 * already said, the part that fits when this one does not, parts side by
 * side, a photo under two fingers, and a line of the basket pushed out and
 * taken back. Local shop only: it fills a basket on this phone and orders
 * nothing.
 */
const SHOP = process.env.SHOP_URL ?? 'http://localhost:3000';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(SHOP)) process.exit(1);

let failures = 0;
const check = (cond, what, detail) => {
  if (!cond) failures++;
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`);
};
const json = async (path) => (await (await fetch(`${SHOP}${path}`)).json()).data;
const plain = (s) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2066-\u2069]/g, '');

const bmw = (await json('/api/v1/vehicles/engines?make=bmw&model=serie-1-e87'))[0].id;
const clio = (await json('/api/v1/vehicles/engines?make=renault&model=clio-iv')).find((e) => /dCi/.test(e.name));

/** The page in front: the tabs and the screens under it stay in the document. */
async function phone(run, how = {}) {
  const { browser, page, errors } = await open(how);
  try {
    await addBmw(page);
    const says = async (s) => plain(await page.evaluate(() => document.body.innerText)).toLowerCase().includes(s.toLowerCase());
    const go = async (path, wait = 1400) => {
      await page.goto(APP_URL + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(wait);
    };
    const basket = () => page.evaluate(() => JSON.parse(localStorage.getItem('apa-cart') ?? '{"state":{"items":[]}}').state.items.map((i) => i.productId));
    await run({ page, says, go, basket });
    const real = errors.filter((e) => !/ERR_|Failed to load resource/.test(e));
    check(real.length === 0, 'no console error', real.slice(0, 2));
  } catch (e) {
    check(false, `threw: ${String(e).split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}

/** Two rows whole over the tab bar, wherever a list stands. */
const whole = (page, id) =>
  page.evaluate((testid) => {
    const bar = [...document.querySelectorAll('[role="tablist"]')].at(-1)?.getBoundingClientRect().top ?? innerHeight;
    return [...document.querySelectorAll(`[data-testid="${testid}"]`)].filter((e) => !e.closest('[inert]')).map((e) => e.getBoundingClientRect()).filter((r) => r.top >= 0 && r.bottom <= bar && r.height > 0).length;
  }, id);

/**
 * Where the part page's header has what: the way back, the part's name once scrolled to, and the buttons.
 * `named` waits for the name, which takes a moment to come in after the page has moved.
 */
const header = async (page, named = false) => {
  const look = () =>
    page.evaluate(() => {
      const front = (list) => [...list].filter((e) => !e.closest('[inert]') && e.getBoundingClientRect().width > 0).at(-1);
      const box = (e) => (e ? [Math.round(e.getBoundingClientRect().left), Math.round(e.getBoundingClientRect().right)] : null);
      const name = front(document.querySelectorAll('[data-testid="product-heading"]'));
      const back = front([...document.querySelectorAll('[role="button"], button, a')].filter((e) => /, back$/.test(e.getAttribute('aria-label') ?? '')));
      return { back: box(back), name: box(name), buttons: box(front(document.querySelectorAll('[data-testid="product-island"]'))), seen: name ? getComputedStyle(name).opacity === '1' : false };
    });
  let at = await look();
  for (let i = 0; named && !at.seen && i < 8; i++) {
    await page.waitForTimeout(200);
    at = await look();
  }
  return at;
};

const jobs = () =>
  phone(async ({ page, says, go, basket }) => {
    // ---- a job: everything it takes, ticked when the shop confirmed it
    const oil = await json(`/api/v1/catalogue/jobs/vidange?engine=${bmw}`);
    const sure = oil.kinds.filter((k) => k.products[0]?.fitment === 'FITS');
    await go('/');
    check((await page.getByTestId('job-rail').count()) === 1 && (await says('Que voulez-vous faire ?')), 'home: what do you want to do');
    await page.getByTestId('job-vidange').click();
    await page.waitForTimeout(1600);
    check(page.url().includes('/travaux/vidange') && (await says('Faire la vidange')), 'job: opens on its page', page.url());
    const ticked = await page.locator('[data-testid^="tick-"][aria-checked="true"]').count();
    check(ticked === sure.length && ticked > 0, 'job: ticked are the kinds confirmed for the car, and no other', { ticked, sure: sure.length });
    check((await page.locator('[data-testid^="kind-"]').count()) === oil.kinds.length, 'job: a line for each kind of part', oil.kinds.length);

    // Another of the same kind, from its sheet, is ticked by being chosen.
    const many = oil.kinds.find((k) => k.products.length > 1 && k.products[0].fitment === 'FITS');
    await page.getByTestId(`others-${many.slug}`).click();
    await page.waitForTimeout(700);
    await page.getByRole('radio').nth(1).click();
    await page.waitForTimeout(700);
    check(plain(await page.getByTestId(`kind-${many.slug}`).textContent()).includes(plain(many.products[1].name)), 'job: another choice takes its place on the list', many.products[1].name);
    // One taken off, the rest in the basket together.
    const off = sure.find((k) => k.slug !== many.slug);
    await page.getByTestId(`tick-${off.slug}`).click();
    await page.getByTestId('job-add').click();
    await page.waitForTimeout(700);
    const wanted = sure.filter((k) => k.slug !== off.slug).map((k) => (k.slug === many.slug ? k.products[1] : k.products[0]).id);
    const inside = await basket();
    check(inside.length === wanted.length && wanted.every((id) => inside.includes(id)), 'job: one button puts in what is ticked, and only that', { inside: inside.length, wanted: wanted.length });
    // What it comes to is the shop's own answer: the bar says "Ajouté au panier" until it is there.
    let bar = '';
    for (let i = 0; i < 12 && !/ DT/.test(bar); i++, await page.waitForTimeout(250)) bar = plain(await page.getByTestId('basket-bar').innerText());
    check(bar.startsWith(String(wanted.length)) && / DT/.test(bar), 'job: the basket comes up with its number and what it comes to', bar);
  });

const searches = () =>
  phone(async ({ page, says, go }) => {
    // ---- the parts come first
    await go('/recherche?q=filtre', 1800);
    const seen = await whole(page, 'result-row');
    check(seen >= 4, 'search: four parts or more whole on the first screen', seen);
    const bold = await page.evaluate(() => [...document.querySelectorAll('[data-testid="result-row"] span')].filter((s) => /^filtre$/i.test(s.textContent)).length);
    check(bold > 0, 'search: the word typed stands out in the names', bold);
    check(plain(await page.getByTestId('search-count').textContent()).match(/^\d+ résultats$/), 'search: how many, in a word');

    // ---- the words that name a job
    await go('/recherche?q=vidange', 1800);
    await page.getByTestId('search-job').click();
    await page.waitForTimeout(1200);
    check(page.url().includes('/travaux/vidange'), 'search: "vidange" leads to the job', page.url());

    // ---- inside a family, from its page
    await go('/famille/freinage');
    await page.getByTestId('family-search').first().click();
    await page.waitForTimeout(1100);
    const field = page.getByTestId('search-field');
    check((await field.getAttribute('placeholder')) === 'Rechercher dans Freinage', 'search: inside the family it was opened from', await field.getAttribute('placeholder'));
    check(await says('Disque de frein'), 'search: its shelves are there before a word is typed');
    await page.keyboard.type('plaquette', { delay: 20 });
    await page.waitForTimeout(1500);
    const inFamily = await json(`/api/v1/search?q=plaquette&family=freinage&engine=${bmw}&take=30`);
    check((await page.getByTestId('result-row').count()) === inFamily.products.length, 'search: only that family is searched', inFamily.products.length);
    await field.fill('filtre');
    await page.waitForTimeout(1500);
    check((await says('Rien dans Freinage pour « filtre »')) && (await says('Dans tout le catalogue')), 'search: found elsewhere, and said to be from elsewhere');
    await page.getByTestId('search-inside').click();
    await page.waitForTimeout(1500);
    check(!(await says('Rien dans Freinage')) && (await field.getAttribute('placeholder')) !== 'Rechercher dans Freinage', 'search: the family is taken off with its pill');

    // ---- nothing found is not a dead end
    await go('/recherche?q=xkqzw', 1800);
    check((await says('Aucune pièce pour')) && (await says('Essayez plutôt')) && (await says('Demander à la boutique')), 'search: nothing found offers families, and the shop');
  });

const parts = () =>
  phone(async ({ page, says, go }) => {
    // ---- the page opens on what the list said, whatever the shop takes to answer
    await go('/famille/filtres');
    // A part says its brand first ("Febi, Filtre…"); the families above say only their name.
    const tile = page.locator('[role="button"][aria-label*=", Filtre à"]:visible').first();
    const name = plain((await tile.getAttribute('aria-label')).split(', ').find((s) => s.startsWith('Filtre')));
    let late = 0;
    await page.route('**/api/v1/products/*?engine=*', async (route) => {
      late++;
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue();
    });
    await tile.click({ position: { x: 60, y: 60 } });
    await page.waitForTimeout(700);
    const first = await page.evaluate(() => {
      const big = [...document.querySelectorAll('div[dir]')].filter((e) => !e.closest('[inert]') && parseFloat(getComputedStyle(e).fontSize) >= 20).map((e) => e.textContent);
      return big.join(' | ');
    });
    check(late > 0 && page.url().includes('/produit/') && plain(first).includes(name) && /DT/.test(first), 'part: its name and price are there before the shop has answered', plain(first).slice(0, 90));
    await page.waitForTimeout(2600);
    check(await says('Compatibilité'), 'part: and the rest when it has');
    await page.unroute('**/api/v1/products/*?engine=*');

    // ---- the verdict is whole above the purchase bar, on an iPhone's height
    const at = await page.evaluate(() => {
      const fit = [...document.querySelectorAll('[data-testid="fit-info"]')].filter((e) => !e.closest('[inert]')).at(-1).getBoundingClientRect();
      const add = [...document.querySelectorAll('[aria-label="Ajouter au panier"]')].filter((e) => !e.closest('[inert]')).at(-1).getBoundingClientRect();
      return { verdict: Math.round(fit.bottom), bar: Math.round(add.top - 16) };
    });
    check(at.verdict <= at.bar, 'part: the verdict is in view as the page opens', at);

    // ---- side by side with its kind, under a header that says which part this is
    await scrollTo(page, 700);
    const head = await header(page, true);
    check(head.seen && head.back[1] <= head.name[0] && head.name[1] <= head.buttons[0], 'part: its name in the header stands between the way back and the buttons', head);
    const table = page.getByTestId('compare').last();
    check((await says('Comparer')) && plain(await table.textContent()).includes('Cette pièce') && plain(await table.textContent()).includes('Le moins cher'), 'compare: this part beside others, and the cheapest said');

    // ---- this one does not fit, that one does
    await page.evaluate((v) => localStorage.setItem('apa-vehicle', JSON.stringify({ state: { vehicles: [v], active: v }, version: 0 })), {
      makeId: 'renault', makeName: 'Renault', makeSlug: 'renault', modelId: 'clio-iv', modelName: 'Clio IV', modelSlug: 'clio-iv', engineId: clio.id, engineName: clio.name,
    });
    const pads = (await json(`/api/v1/search?q=plaquettes&engine=${clio.id}&take=30`)).products;
    const wrong = pads.find((p) => p.fitment === 'DOES_NOT_FIT');
    const right = pads.find((p) => p.fitment === 'FITS');
    if (!wrong || !right) return check(false, 'data: brake pads that fit the Clio and others that do not');
    await go(`/produit/${wrong.slug}`, 2200);
    const instead = page.getByTestId('fit-instead');
    check(plain(await instead.textContent()).includes(plain(right.name)) && plain(await instead.textContent()).includes('Va sur votre Renault Clio IV'), 'misfit: the one that fits is offered in its place', right.name);
    await instead.click();
    await page.waitForTimeout(1500);
    check(page.url().endsWith(right.slug) && (await says('Compatible avec votre Renault Clio IV')), 'misfit: and opens', page.url());
  });

const photos = () =>
  phone(async ({ page, go }) => {
    // The shop's own drawings stand in for photographs: this catalogue has none.
    const pictures = ['/api/part-art/freinage.svg', '/api/part-art/filtres.svg'];
    await page.route('**/api/v1/products/*?engine=*', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      await route.fulfill({ response: res, json: { data: { ...body.data, gallery: pictures, imageUrl: pictures[0] } } });
    });
    const [part] = (await json('/api/v1/catalogue/products?family=freinage')).products;
    await go(`/produit/${part.slug}`, 1800);
    const state = () =>
      page.evaluate(() => {
        const v = document.querySelector('[data-testid="photo-viewer"]');
        if (!v) return null;
        const m = (el) => new DOMMatrix(getComputedStyle(el).transform);
        const slides = [...v.firstElementChild.children];
        return { sizes: slides.map((s) => Math.round(m(s).a * 100) / 100), strip: Math.round(m(v.firstElementChild).e) };
      });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const drag = async (from, step, n = 9) => {
      await touch('touchStart', [from]);
      for (let i = 1; i <= n; i++) {
        await touch('touchMove', [[from[0] + step[0] * i, from[1] + step[1] * i]]);
        await page.waitForTimeout(16);
      }
      await touch('touchEnd', []);
      await page.waitForTimeout(700);
    };
    await page.getByTestId('photo-open').click();
    await page.waitForTimeout(900);
    check((await state())?.sizes[0] === 1, 'photo: the whole screen, at its own size');
    await touch('touchStart', [[180, 400], [210, 440]]);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', [[180 - i * 7, 400 - i * 9], [210 + i * 7, 440 + i * 9]]);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(700);
    const near = await state();
    check(near.sizes[0] > 2, 'photo: two fingers bring it closer', near.sizes);
    const twice = async () => {
      for (let i = 0; i < 2; i++) {
        await touch('touchStart', [[200, 400]]);
        await page.waitForTimeout(30);
        await touch('touchEnd', []);
        await page.waitForTimeout(90);
      }
      await page.waitForTimeout(600);
    };
    await twice();
    check((await state()).sizes[0] === 1, 'photo: a double tap puts it back');
    // Well past the middle: a browser under load says the finger stopped before it left, and a photo let go short of half way goes back.
    await drag([350, 400], [-28, 0], 11);
    check((await state()).strip < -300, 'photo: a finger turns to the next', await state());
    await drag([200, 300], [0, 24]);
    check((await state()) === null, 'photo: pulled down, it is put away');
    await page.getByTestId('photo-open').click();
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Fermer la photo' }).click();
    await page.waitForTimeout(700);
    check((await state()) === null, 'photo: and its cross closes it too');
  });

const basketAndLists = () =>
  phone(async ({ page, says, go, basket }) => {
    const three = (await json('/api/v1/catalogue/products?inStock=1')).products.slice(0, 3);
    await page.evaluate(
      (items) => localStorage.setItem('apa-cart', JSON.stringify({ state: { items }, version: 0 })),
      three.map((p) => ({ productId: p.id, slug: p.slug, name: p.name, sku: p.sku, brand: p.brand, familySlug: p.familySlug, imageUrl: p.imageUrl, qty: 1 })),
    );
    const ids = three.map((p) => p.id);
    await go('/panier', 2000);
    const row = async (p) => page.getByRole('button', { name: p.name, exact: true }).first().boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const push = async (p, by) => {
      const box = await row(p);
      const y = box.y + box.height / 2;
      await touch('touchStart', [[330, y]]);
      for (let i = 1; i <= 10; i++) {
        await touch('touchMove', [[330 - (by * i) / 10, y]]);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(120);
      await touch('touchEnd', []);
      await page.waitForTimeout(700);
    };
    // A little: the button stands open. Pressed, the line goes; "Annuler" puts it back where it was.
    await push(three[1], 110);
    await page.getByRole('button', { name: 'Retirer', exact: true }).and(page.getByTestId('swipe-action')).click();
    await page.waitForTimeout(700);
    check(JSON.stringify(await basket()) === JSON.stringify([ids[0], ids[2]]) && (await says('Pièce retirée')), 'basket: a line pushed aside is taken out');
    const over = await page.evaluate(() => {
      const find = (t) => [...document.querySelectorAll('div[dir]')].filter((e) => !e.closest('[inert]') && e.textContent === t).at(-1)?.getBoundingClientRect();
      return { said: Math.round(find('Annuler').bottom), pay: Math.round(find('Commander')?.top ?? find('Se connecter pour commander').top) };
    });
    check(over.said < over.pay, 'basket: the message stands over the way on, not on it', over);
    await page.getByText('Annuler', { exact: true }).click();
    await page.waitForTimeout(500);
    check(JSON.stringify(await basket()) === JSON.stringify(ids), 'basket: "Annuler" puts it back where it was');
    await push(three[0], 260);
    check(!(await basket()).includes(ids[0]), 'basket: pushed past half way, it goes by itself');
    // The whole of it, and back.
    await page.getByRole('button', { name: 'Vider le panier' }).first().click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Vider le panier' }).last().click();
    await page.waitForTimeout(700);
    check((await basket()).length === 0 && (await says('Panier vidé')), 'basket: emptied, and said');
    await page.getByText('Annuler', { exact: true }).click();
    await page.waitForTimeout(600);
    check((await basket()).length === 2, 'basket: and filled again');

    // ---- a list already seen is there at once, and is asked for again behind it
    await go('/catalogue', 1500);
    const open1 = page.getByTestId('family-grid').getByRole('button', { name: /^Freinage/ });
    await open1.click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await page.waitForTimeout(700);
    // A minute later, on a shop that has become slow.
    await page.evaluate(() => {
      const real = Date.now.bind(Date);
      Date.now = () => real() + 60_000;
    });
    let asked = 0;
    await page.route('**/api/v1/catalogue/products?*family=freinage*', async (route) => {
      asked++;
      await new Promise((r) => setTimeout(r, 3000));
      const res = await route.fetch();
      const body = await res.json();
      body.data.products[0].name = 'Disque renommé par la boutique';
      await route.fulfill({ response: res, json: body });
    });
    await open1.click();
    await page.waitForTimeout(900);
    const tiles = await page.locator('[aria-label*=", "][aria-label*="frein"][role="button"]:visible').count();
    check(asked === 1 && tiles > 0 && !(await says('Disque renommé')), 'lists: one already seen is shown at once while it is asked for again', { asked, tiles });
    await page.waitForTimeout(3200);
    check(await says('Disque renommé par la boutique'), 'lists: and changes by itself when the shop has changed it');
  });

const arabic = () =>
  phone(
    async ({ page, says, go }) => {
      // ---- the header turned as the page under it is
      // A part whose page is long enough to leave its own title behind: which comes first in a family changes with what is ordered.
      const room = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('div')].filter((e) => !e.closest('[inert]') && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight)));
      for (const part of (await json('/api/v1/catalogue/products?family=freinage')).products) {
        await go(`/produit/${part.slug}`, 1800);
        if ((await room()) > 640) break;
      }
      await scrollTo(page, 640);
      const at = await header(page, true);
      check(at.seen && at.buttons[1] <= at.name[0] && at.name[1] <= at.back[0], 'arabic: the way back is on the right, the name beside it, the buttons on the left', at);
      await page.locator('[aria-label="أضف إلى السلة"]:visible').last().click();
      await page.waitForTimeout(1100);
      const opened = await header(page);
      check(opened.buttons[1] > at.buttons[1] && opened.buttons[1] <= opened.name[0], 'arabic: and the name gives way when they open to say "added"', opened);

      // ---- an address nobody has any more
      await go('/une-page-disparue');
      check((await says('لم تعد هذه الصفحة موجودة')) && !(await says('Unmatched')), 'gone: an old address says so in the language of the app');
      await page.getByRole('button', { name: 'تصفّح الكتالوج' }).last().click();
      await page.waitForTimeout(1200);
      check(page.url().endsWith('/catalogue'), 'gone: and leads to the catalogue', page.url());
    },
    { locale: 'ar-TN' },
  );

// ONLY=basket runs one of them after a fix. Three phones at a time: the shop's own limit on one address.
const all = { jobs, searches, parts, photos, basket: basketAndLists, arabic };
const wanted = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(all);
for (let i = 0; i < wanted.length; i += 3) await Promise.all(wanted.slice(i, i + 3).map((name) => all[name]()));
console.log(failures ? `\n${failures} check(s) failed` : '\nevery check passed');
process.exit(failures ? 1 : 0);
