import { createRequire } from 'node:module';

const { PNG } = createRequire(import.meta.url)('pngjs');

/**
 * Every word and icon on the screen, measured against what is really painted
 * behind it — the picture, not the style sheet. A style says "white on navy"
 * and is right; the page shows white on a photograph, a gradient, a sheet
 * that came up in the wrong colour. So: the ink is the element's own colour,
 * the ground is the commonest pixel in its box.
 *
 * Returns what falls short: 4.5 for words, 3 for large ones (24 px, or 18.7
 * and bold) and for icons — WCAG AA. A disabled control is exempt, there and
 * here.
 *
 * What falls short is looked at twice, half a second apart, and counts when it
 * is still there: between reading the page and photographing it, a picture may
 * take the place of the icon that stood in for it.
 */
export async function unreadable(page) {
  const first = await look(page);
  if (!first.poor.length) return first;
  await page.waitForTimeout(500);
  const still = new Set((await look(page)).poor.map((x) => `${x.text}|${x.at}`));
  return { measured: first.measured, poor: first.poor.filter((x) => still.has(`${x.text}|${x.at}`)) };
}

async function look(page) {
  const inks = await page.evaluate(() => {
    const seen = [];
    const bars = [...document.querySelectorAll('[role="tablist"]')].map((bar) => ({ bar, box: bar.getBoundingClientRect() }));
    const rgba = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return [r, g, b, a];
    };
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
      // A picture the phone draws (🎉) has colours of its own: the ink of its box is nobody's.
      if (/^[\p{Extended_Pictographic}\ufe0f\u200d\s]+$/u.test(own)) continue;
      if (!own || el.closest('[aria-disabled="true"],[inert],svg')) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) continue;
      // Under the floating bar, or in its shadow, a word is on its way out of sight.
      if (bars.some(({ bar, box }) => !bar.contains(el) && r.bottom > box.top - 4 && r.top < box.bottom + 28 && r.right > box.left && r.left < box.right)) continue;
      // All of it there, top and bottom: what a thumb finds at each is it, or the control it belongs to — not a header it is sliding under.
      const there = [0.12, 0.5, 0.88].every((at) => {
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * at);
        if (!hit) return false;
        if (hit === el || el.contains(hit)) return true;
        const h = hit.getBoundingClientRect();
        return hit.contains(el) && h.width * h.height <= innerWidth * innerHeight * 0.5;
      });
      if (!there) continue;
      const style = getComputedStyle(el);
      const colour = rgba(style.color);
      if (!colour) continue;
      let opacity = colour[3];
      for (let p = el; p; p = p.parentElement) opacity *= Number(getComputedStyle(p).opacity);
      // Half-gone: a row fading in, a figure being replaced.
      if (opacity < 0.62) continue;
      const icon = /feather|awesome|icon/i.test(style.fontFamily);
      const size = parseFloat(style.fontSize);
      const bold = /700|800|Bold/.test(style.fontFamily) || Number(style.fontWeight) >= 700;
      seen.push({
        text: icon ? `icon ${size}` : own.slice(0, 40),
        box: [Math.floor(r.left), Math.floor(r.top), Math.ceil(r.width), Math.ceil(r.height)],
        colour: colour.slice(0, 3),
        opacity,
        need: icon || size >= 24 || (bold && size >= 18.6) ? 3 : 4.5,
      });
    }
    return seen;
  });
  const shot = PNG.sync.read(await page.screenshot());
  const scale = shot.width / page.viewportSize().width;
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const poor = [];
  for (const ink of inks) {
    const [x, y, w, h] = ink.box.map((v) => Math.round(v * scale));
    const count = new Map();
    for (let j = Math.max(0, y); j < Math.min(shot.height, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(shot.width, x + w); i++) {
        const at = (j * shot.width + i) * 4;
        const key = (shot.data[at] >> 2) * 4096 + (shot.data[at + 1] >> 2) * 64 + (shot.data[at + 2] >> 2);
        count.set(key, (count.get(key) ?? 0) + 1);
      }
    }
    // The ground is the commonest colour that is not the ink itself (a heavy title is mostly ink).
    const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => [((k >> 12) & 63) * 4 + 2, ((k >> 6) & 63) * 4 + 2, (k & 63) * 4 + 2]);
    const ground = ranked.find((g) => Math.max(...g.map((v, i) => Math.abs(v - ink.colour[i]))) > 24) ?? ranked[0];
    if (!ground) continue;
    const seen = ink.colour.map((v, i) => v * ink.opacity + ground[i] * (1 - ink.opacity));
    const got = ratio(seen, ground);
    if (got < ink.need - 0.05) poor.push({ text: ink.text, got: Number(got.toFixed(2)), need: ink.need, ink: seen.map(Math.round).join(','), ground: ground.join(','), at: ink.box.slice(0, 2).join(',') });
  }
  return { measured: inks.length, poor };
}

/** The same down the whole page: what is in sight, then a screen further, up to `screens` times. */
export async function readThrough(page, { screens = 3, step = 600 } = {}) {
  // Not while something is still on its way: there is little to read then, and it would pass.
  await page.waitForFunction(() => ![...document.querySelectorAll('[role="progressbar"][aria-label]')].some((g) => !g.closest('[inert]') && g.getClientRects().length), null, { timeout: 8000 }).catch(() => {});
  let measured = 0;
  const poor = [];
  for (let screen = 0; screen < screens; screen++) {
    const found = await unreadable(page);
    measured += found.measured;
    poor.push(...found.poor.map((x) => ({ screen, ...x })));
    const more = await page.evaluate((by) => {
      const el = [...document.querySelectorAll('div')]
        .filter((d) => !d.closest('[inert]') && d.scrollHeight > d.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(d).overflowY))
        .sort((a, b) => b.clientHeight - a.clientHeight)[0];
      if (!el) return false;
      const from = el.scrollTop;
      el.scrollTop += by;
      return el.scrollTop > from + 40;
    }, step);
    if (!more) break;
    await page.waitForTimeout(450);
  }
  return { measured, poor };
}
