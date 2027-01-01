/** Everything measurable about one rendered screen. */
export async function inspect(page, width) {
  return page.evaluate((W) => {
    const out = { hScroll: document.documentElement.scrollWidth > W + 1, offscreen: [], clipped: [], small: [] };
    const seen = new Set();

    /** Is this node inside something that scrolls sideways on purpose? */
    const inHorizontalScroller = (el) => {
      let n = el.parentElement;
      while (n && n !== document.body) {
        const s = getComputedStyle(n);
        if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 4) return true;
        n = n.parentElement;
      }
      return false;
    };

    for (const el of document.querySelectorAll('div,span,button')) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.top < -200 || r.top > window.innerHeight + 2000) continue;
      const cs = getComputedStyle(el);
      const text = (el.textContent || '').trim();

      if (el.children.length === 0 && text) {
        // Clipped text. An ellipsis is not clipping — `numberOfLines` is a
        // deliberate choice and renders as -webkit-line-clamp or
        // text-overflow, so both are excluded. An earlier version of this
        // check reported every truncated product name and was wrong.
        if (
          el.scrollWidth > el.clientWidth + 2 &&
          cs.overflow !== 'visible' &&
          !cs.textOverflow.includes('ellipsis') &&
          cs.webkitLineClamp === 'none'
        ) {
          const k = 'clip:' + text.slice(0, 28);
          if (!seen.has(k)) { seen.add(k); out.clipped.push({ text: text.slice(0, 28), want: el.scrollWidth, got: el.clientWidth }); }
        }
        if (r.right > W + 1 && !inHorizontalScroller(el)) {
          const k = 'off:' + text.slice(0, 24);
          if (!seen.has(k)) { seen.add(k); out.offscreen.push({ text: text.slice(0, 24), right: Math.round(r.right) }); }
        }
      }

      if (el.getAttribute('role') === 'button' || el.tagName === 'BUTTON') {
        if (r.height < 43.5 || r.width < 43.5) {
          const name = el.getAttribute('aria-label') || text.slice(0, 24);
          const k = `tap:${name}:${Math.round(r.width)}x${Math.round(r.height)}`;
          if (!seen.has(k)) { seen.add(k); out.small.push({ control: name, w: Math.round(r.width), h: Math.round(r.height) }); }
        }
      }
    }
    return out;
  }, width);
}


/**
 * Rows that hold more than they have room for: what stands at their end is
 * pushed past it, out of its card or off the screen, and nothing says so.
 * Each with its words and by how much. `open` lays rows out as a phone does,
 * so what a browser would have squeezed is seen here.
 */
export async function pushedOut(page) {
  return page.evaluate(() => {
    const found = [];
    const seen = new Set();
    for (const el of document.querySelectorAll('div')) {
      const cs = getComputedStyle(el);
      if (cs.display !== 'flex' || !cs.flexDirection.startsWith('row') || cs.flexWrap !== 'nowrap' || /auto|scroll/.test(cs.overflowX) || el.closest('[inert]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 4) continue;
      let slides = false;
      for (let n = el.parentElement; n && n !== document.body && !slides; n = n.parentElement) slides = /auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 4;
      if (slides) continue;
      let left = Infinity;
      let right = -Infinity;
      for (const child of el.children) {
        const s = getComputedStyle(child);
        const b = child.getBoundingClientRect();
        if (s.position === 'absolute' || s.position === 'fixed' || !b.width) continue;
        // With its margins: one pulled over the edge on purpose, a back arrow or a tick, is not pushed there.
        left = Math.min(left, b.left - (parseFloat(s.marginLeft) || 0));
        right = Math.max(right, b.right + (parseFloat(s.marginRight) || 0));
      }
      const by = Math.max(right - (r.right - parseFloat(cs.paddingRight)), r.left + parseFloat(cs.paddingLeft) - left);
      // Without the icons, which are letters of a font of their own.
      const text = (el.textContent || '').replace(/[\ue000-\uf8ff]/g, '').trim().slice(0, 40);
      if (by > 1.5 && !seen.has(text)) { seen.add(text); found.push({ text, by: Math.round(by) }); }
    }
    return found;
  });
}
