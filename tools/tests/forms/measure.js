/* Runs inside the page (gates.mjs). window.efbGate.<check>() → list of findings about the forms on it. */
window.efbGate = (() => {
  const forms = () => [...document.querySelectorAll('.body_efb')];
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length > 0;
  const name = (el) => `form ${el.closest('.body_efb')?.id || '?'} › ${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}`;
  const words = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => { const k = a[3] + b[3] * (1 - a[3]); return k ? [0, 1, 2].map((i) => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / k).concat(k) : [0, 0, 0, 0]; };
  const lum = (c) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const ground = (el) => { let c = [0, 0, 0, 0]; for (let e = el; e; e = e.parentElement) { c = over(c, rgba(getComputedStyle(e).backgroundColor)); if (c[3] >= 0.999) return c; } return over(c, [255, 255, 255, 1]); };
  return {
    overflow() {
      const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      return wide > 0 ? [`page is ${wide}px too wide`] : [];
    },
    // Every id once, and everything that points to an id finds it inside its own form.
    ids() {
      const out = [], n = {};
      for (const el of document.querySelectorAll('[id]')) n[el.id] = (n[el.id] || 0) + 1;
      for (const [id, c] of Object.entries(n)) if (c > 1) out.push(`id ${c} times: ${id}`);
      for (const f of forms()) for (const at of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) for (const el of f.querySelectorAll(`[${at}]`)) for (const id of el.getAttribute(at).split(/\s+/).filter(Boolean)) {
        const t = document.getElementById(id);
        if (t && !f.contains(t)) out.push(`${name(el)} ${at} → #${id} is in another form`);
      }
      return out;
    },
    headings() {
      const out = [], hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => shown(h) && !h.closest('header,footer'));
      let last = 0;
      for (const h of hs) { const l = +h.tagName[1]; if (l > last + 1 && h.closest('.body_efb')) out.push(`H${last} → H${l} “${words(h)}”`); last = l; }
      return out;
    },
    contrast() {
      const out = [];
      for (const f of forms()) {
        const walk = document.createTreeWalker(f, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const t = walk.currentNode, el = t.parentElement;
          if (!t.data.trim() || !el || el.closest('script,style,option') || !shown(el) || el.closest('[disabled]')) continue;
          const s = getComputedStyle(el), px = parseFloat(s.fontSize), need = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5, g = ground(el), c = ratio(over(rgba(s.color), g), g);
          if (c < need - 0.02) out.push(`${name(el)}.${[...el.classList].filter((x) => /^text-|^btn/.test(x)).join('.')} ${c.toFixed(2)} “${t.data.trim().slice(0, 30)}”`);
        }
        for (const el of f.querySelectorAll('input,textarea')) if (el.placeholder && shown(el)) { const s = getComputedStyle(el, '::placeholder'), g = ground(el), k = rgba(s.color), c = ratio(over([k[0], k[1], k[2], k[3] * +s.opacity], g), g); if (c < 4.48) out.push(`${name(el)} placeholder ${c.toFixed(2)}`); }
      }
      return out;
    },
  };
})();
