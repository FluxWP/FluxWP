/* Runs inside the page (gates.mjs). window.flxGate.<check>() → list of findings. */
window.flxGate = (() => {
  const sections = () => [...document.querySelectorAll('.flx-s')];
  const where = (el) => {
    const s = el.closest('.flx-s');
    const n = s ? s.className.match(/flx-s--([a-z-]+)|look-([a-z-]+)|tone-([a-z-]+)|is-([a-z-]+)/g) || [] : [];
    return `${s ? s.dataset.type || n.join(' ') : 'page'} › ${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].join('.') : ''}`;
  };
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && el.getClientRects().length > 0;
  // Drawn by another package (a form of Flux Forms).
  const foreign = (el) => !!el.closest('form,.efb,[id*=efb]');
  const words = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  // Text hidden for the eye only.
  const srOnly = (el) => { for (let e = el; e && !e.matches('.flx-s'); e = e.parentElement) { const c = getComputedStyle(e); if (c.clipPath === 'inset(50%)' || (e.offsetWidth <= 1 && c.overflow === 'hidden')) return true; } return false; };

  /* Colours */
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const memo = new Map();
  const rgba = (c) => {
    if (!memo.has(c)) { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; memo.set(c, [d[0], d[1], d[2], d[3] / 255]); }
    return memo.get(c);
  };
  const over = (a, b) => { const k = a[3] + b[3] * (1 - a[3]); return k ? [0, 1, 2].map((i) => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / k).concat(k) : [0, 0, 0, 0]; };
  const lum = (c) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // Flat ground behind an element; null when a picture is involved.
  const ground = (el) => {
    let c = [0, 0, 0, 0];
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== 'none') return null;
      c = over(c, rgba(s.backgroundColor));
      if (c[3] >= 0.999) return c;
      if (e.matches('.flx-over, [class*="over"], .flx-slide, figure') && e.closest('.flx-s') && e.querySelector('img')) return null;
    }
    return over(c, [255, 255, 255, 1]);
  };
  const texts = (root) => {
    const out = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode, el = n.parentElement;
      if (n.data.trim() && el && !el.closest('script,style,noscript,option') && shown(el) && !srOnly(el)) out.push([n, el]);
    }
    return out;
  };
  // A form of another package brings its own colours: it must be readable on our box, its details are its own.
  const need = (el) => { if (foreign(el)) return 3; const s = getComputedStyle(el), px = parseFloat(s.fontSize); return px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5; };

  return {
    count: () => sections().length,

    overflow() {
      const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth, out = [];
      const W = document.documentElement.clientWidth;
      for (const s of sections()) {
        for (const el of s.querySelectorAll('*')) {
          const r = el.getBoundingClientRect();
          if (r.width < 2 || (r.right <= W + 1 && r.left >= -1) || srOnly(el)) continue;
          // Things that scroll or are cut on purpose are fine.
          let e = el.parentElement, clipped = false;
          for (; e && e !== s.parentElement; e = e.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(e).overflowX)) { clipped = true; break; }
          if (!clipped) { out.push(`${where(el)} ${Math.round(r.left)}…${Math.round(r.right)} “${words(el)}”`); break; }
        }
        // Text cut by its own box.
        for (const [, el] of texts(s)) {
          const b = el.closest('a,button,h1,h2,h3,h4,p,dd,dt,li,summary,span,strong') || el, c = getComputedStyle(b);
          if (/hidden|clip/.test(c.overflowX) && b.scrollWidth > b.clientWidth + 1 && b.clientWidth) out.push(`${where(b)} cut “${words(b)}”`);
        }
      }
      if (wide > 0) out.unshift(`page is ${wide}px too wide`);
      return out;
    },

    headings() {
      const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => h.closest('.flx-s') && !foreign(h)), out = [];
      const h1 = [...document.querySelectorAll('h1')].filter(shown);
      if (h1.length !== 1) out.push(`${h1.length} H1`);
      let last = 0;
      for (const h of hs) { const l = +h.tagName[1]; if (l > last + 1) out.push(`${where(h)} H${last} → H${l} “${words(h)}”`); last = l; if (!h.textContent.trim()) out.push(`${where(h)} empty`); }
      return out;
    },

    html() {
      const out = [], seen = new Map();
      for (const el of document.querySelectorAll('.flx-s, .flx-s [id]')) if (el.id && !foreign(el)) { if (document.querySelectorAll('#' + CSS.escape(el.id)).length > 1 && !seen.has(el.id)) out.push(`id twice: ${el.id}`); seen.set(el.id, 1); }
      for (const s of sections()) {
        for (const i of s.querySelectorAll('img')) { if (!i.hasAttribute('alt')) out.push(`${where(i)} no alt`); if (!i.getAttribute('width') || !i.getAttribute('height')) out.push(`${where(i)} no size`); }
        for (const a of s.querySelectorAll('a,button,summary')) { if (a.querySelector('a,button,input,select')) out.push(`${where(a)} control in a control`); if (!(a.textContent.trim() || a.getAttribute('aria-label') || a.querySelector('img[alt]:not([alt=""])'))) out.push(`${where(a)} no name`); }
        for (const e of s.querySelectorAll('[aria-labelledby],[aria-controls],[aria-describedby]')) for (const at of ['aria-labelledby', 'aria-controls', 'aria-describedby']) for (const id of (e.getAttribute(at) || '').split(/\s+/).filter(Boolean)) if (!document.getElementById(id)) out.push(`${where(e)} ${at} → #${id} is missing`);
        for (const e of s.querySelectorAll('ul>:not(li),ol>:not(li),dl>:not(dt,dd,div),p div,p ul,p h2,p p')) out.push(`${where(e)} is not allowed in ${e.parentElement.tagName.toLowerCase()}`);
        for (const e of s.querySelectorAll('[style]')) if (/[<>]|expression|url\(/i.test(e.getAttribute('style'))) out.push(`${where(e)} style ${e.getAttribute('style').slice(0, 60)}`);
      }
      return out;
    },

    // Controls a finger must hit. A link inside a sentence is exempt (WCAG 2.5.8).
    touch(min = 44) {
      const out = [];
      for (const s of sections()) for (const el of s.querySelectorAll('a,button,summary,input,select,textarea,[role=button]')) {
        if (!shown(el) || srOnly(el) || foreign(el)) continue;
        // The words around a radio button or a tick box are part of it.
        let r = (el.matches('[type=radio],[type=checkbox]') && el.closest('label') || el).getBoundingClientRect();
        // The clickable area can be a ::after over the whole card.
        const a = getComputedStyle(el, '::after');
        if (a.content !== 'none' && a.position === 'absolute' && getComputedStyle(el).position === 'static') { let p = el.parentElement; while (p && getComputedStyle(p).position === 'static') p = p.parentElement; if (p) r = p.getBoundingClientRect(); }
        else if (a.content !== 'none' && a.position === 'absolute') { const t = -parseFloat(a.top) || 0, b = -parseFloat(a.bottom) || 0, l = -parseFloat(a.left) || 0, q = -parseFloat(a.right) || 0; r = { width: r.width + Math.max(0, l) + Math.max(0, q), height: r.height + Math.max(0, t) + Math.max(0, b) }; }
        const inline = getComputedStyle(el).display === 'inline' && el.parentElement.textContent.trim().length > el.textContent.trim().length + 1;
        if (!inline && (r.height < min - 0.5 || r.width < min - 0.5)) out.push(`${where(el)} ${Math.round(r.width)}×${Math.round(r.height)} “${words(el)}”`);
      }
      return out;
    },

    contrast() {
      const out = [];
      for (const s of sections()) {
        for (const [n, el] of texts(s)) {
          const g = ground(el);
          if (!g) { el.dataset.flxPicture = '1'; continue; } // Measured on a screenshot.
          const c = ratio(over(rgba(getComputedStyle(el).color), g), g);
          if (c < need(el) - 0.05) out.push(`${where(el)} ${c.toFixed(2)} “${n.data.trim().slice(0, 30)}”`);
        }
      }
      return out;
    },

    // Texts on pictures, for the screenshot: section number, box, colour, needed ratio.
    pictures() {
      return sections().map((s, i) => {
        const b = s.getBoundingClientRect(), rows = [];
        for (const [n, el] of texts(s)) if (el.dataset.flxPicture) {
          const range = document.createRange(); range.selectNodeContents(n);
          for (const r of range.getClientRects()) if (r.width > 3 && r.left < innerWidth && r.right > 0) rows.push({ x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, color: rgba(getComputedStyle(el).color), need: need(el), name: `${where(el)} “${n.data.trim().slice(0, 30)}”` });
        }
        return rows.length ? { i, rows } : null;
      }).filter(Boolean);
    },

    motion() {
      const out = document.getAnimations().filter((a) => a.effect?.target?.closest?.('.flx-s') && a.playState === 'running' && a.effect.getComputedTiming().duration > 1).map((a) => `${where(a.effect.target)} still moves`);
      return out;
    },

    slow() {
      const out = new Set();
      for (const s of sections()) for (const el of s.querySelectorAll('*')) { const c = getComputedStyle(el); for (const t of c.transitionDuration.split(',')) if (parseFloat(t) > 0.2001 && !foreign(el)) out.add(`${where(el)} ${t}`); }
      return [...out];
    },

    lines(max = 70) {
      const out = [];
      for (const s of sections()) for (const p of s.querySelectorAll('p,.flx-prose li')) {
        if (!shown(p) || p.textContent.length < 160 || foreign(p)) continue;
        const c = getComputedStyle(p); ctx.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
        const per = p.clientWidth / (ctx.measureText(p.textContent).width / p.textContent.length);
        if (per > max + 3) out.push(`${where(p)} ${Math.round(per)} characters`);
      }
      return out;
    },

    hidden() { // JS off: nothing waits for a script to be seen.
      const out = [];
      for (const s of sections()) for (const el of s.querySelectorAll('h1,h2,h3,p,li,dd,a')) { if (el.closest('details:not([open])') || !el.textContent.trim() || srOnly(el) || foreign(el)) continue; if (!shown(el)) out.push(`${where(el)} “${words(el)}”`); }
      return out;
    },
  };
})();
