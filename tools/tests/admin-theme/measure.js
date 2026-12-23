/* Runs in the admin page (injected by audit.mjs). Measures every element state without moving the mouse:
 * the state pseudo-classes of all same-origin style sheets also match a class (":hover" becomes ":is(:hover, .__h)"),
 * so specificity, order and media queries stay those of the real page and one style pass covers all elements.
 */
(() => {
  if (window.__theme) return;
  const STATES = {
    normal: [],
    parent: ['__h@up'], // the pointer is on the row, menu item or card, not on the element itself
    hover: ['__h', '__h@up'],
    focus: ['__f', '__fv', '__fw@up'],
    active: ['__h', '__a', '__h@up', '__a@up'],
  };
  const MARKS = ['__h', '__f', '__fv', '__fw', '__a'];
  const PSEUDO = [
    [/:hover\b/g, ':is(:hover,.__h)'],
    [/:focus-visible\b/g, ':is(:focus-visible,.__fv)'],
    [/:focus-within\b/g, ':is(:focus-within,.__fw)'],
    [/:focus(?![-\w])/g, ':is(:focus,.__f)'],
    [/:active\b/g, ':is(:active,.__a)'],
  ];
  const INTERACTIVE =
    'a[href], button, summary, select, textarea, input:not([type=hidden]), [role=button], [role=tab], [role=menuitem], [role=menuitemradio], [role=option], [role=switch], [role=checkbox], [role=radio], [tabindex="0"], .button, label.button, #adminmenu .wp-menu-separator, .wp-list-table tbody > tr';
  /* Not the admin's colours: customer content, previews of e-mails, sites and code, and the test database's own label. */
  const SKIP = '.editor-styles-wrapper, #wp-admin-bar-sqlite-db-integration, [id*="sqlite"], iframe, [data-theme-audit="skip"]';

  /* ── colour ── */
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  function parse(c) {
    let v = cache.get(c);
    if (v) return v;
    let m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(c);
    if (m) v = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    else if ((m = /^color\(srgb ([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([\d.e-]+))?\)$/.exec(c))) v = [cl(m[1]), cl(m[2]), cl(m[3]), m[4] === undefined ? 1 : +m[4]];
    else {
      const read = (bg) => {
        cx.globalCompositeOperation = 'copy';
        cx.fillStyle = bg;
        cx.fillRect(0, 0, 1, 1);
        cx.globalCompositeOperation = 'source-over';
        cx.fillStyle = c;
        cx.fillRect(0, 0, 1, 1);
        return cx.getImageData(0, 0, 1, 1).data;
      };
      const k = read('#000'), w = read('#fff');
      const a = 1 - (w[0] - k[0] + w[1] - k[1] + w[2] - k[2]) / 765;
      v = a <= 0.004 ? [0, 0, 0, 0] : [k[0] / a, k[1] / a, k[2] / a, a];
    }
    cache.set(c, v);
    return v;
  }
  const cl = (n) => Math.max(0, Math.min(255, n * 255));
  const over = (t, b) => { const a = t[3]; return [t[0] * a + b[0] * (1 - a), t[1] * a + b[1] * (1 - a), t[2] * a + b[2] * (1 - a), 1]; };
  const lin = (n) => { n /= 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function oklab(c) {
    const r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, B) };
  }
  const hex = (c) => '#' + c.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');

  /* ── style of one moment; caches live for one state ── */
  let styles, layers;
  const fresh = () => { styles = new Map(); layers = new Map(); };
  const cs = (el, p) => {
    const m = styles.get(el) || styles.set(el, {}).get(el), k = p || '';
    return m[k] || (m[k] = getComputedStyle(el, p || null));
  };
  const COLORS = /(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi;
  /* [colour, ...] options of what the element paints behind its text: more than one for a gradient; null: a picture. */
  function paint(s) {
    const own = parse(s.backgroundColor), img = s.backgroundImage;
    if (img === 'none' || s.maskImage !== 'none' || s.webkitMaskImage !== 'none') return [own];
    if (!/gradient/.test(img) || /conic-gradient/.test(img)) return [own]; // a ring chart has its own plate in the middle
    if (s.backgroundSize !== 'auto' && !/%|cover/.test(s.backgroundSize)) return [own];
    return (img.match(COLORS) || []).map((c) => { const p = parse(c); return p[3] < 1 && own[3] ? over(p, own) : p; });
  }
  /* The composited colours behind an element (its own background included). */
  function behind(el) {
    if (!el || el.nodeType !== 1) return [parse(getComputedStyle(document.documentElement).colorScheme === 'dark' ? '#121212' : '#fff').slice()];
    let v = layers.get(el);
    if (v) return v;
    const s = cs(el), mine = paint(s);
    const under = mine.every((c) => c[3] >= 0.999) ? [[255, 255, 255, 1]] : behind(el.parentElement || (el.getRootNode().host ?? null));
    v = [];
    for (const m of mine) for (const u of under.slice(0, 3)) v.push(over(m, u));
    // A full-size ::before/::after plate under the text (hover pills, selected rows).
    for (const p of ['::before', '::after']) {
      const b = cs(el, p);
      if (b.content === 'none' || b.content === 'normal' || b.position !== 'absolute' || b.maskImage !== 'none') continue;
      if (parseFloat(b.width) < el.clientWidth * 0.8 || parseFloat(b.height) < el.clientHeight * 0.6) continue;
      const c = paint(b)[0], o = +b.opacity;
      if (c && c[3] * o > 0.02 && (b.zIndex === '-1' || p === '::before' || c[3] * o > 0.9)) v = v.map((u) => over([c[0], c[1], c[2], c[3] * o], u));
    }
    v = v.slice(0, 6);
    layers.set(el, v);
    return v;
  }
  function opacity(el) { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +cs(e).opacity; return o; }

  /* ── what to measure ── */
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') return false;
    if (/^rect\(/.test(s.clip) || /inset\((50|100)%/.test(s.clipPath)) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.05) return el.closest('tr,li') && !el.matches('input') ? null : false; // a transparent input sits over its own drawn switch
    return true;
  };
  const words = (el) => { let t = ''; for (const n of el.childNodes) if (n.nodeType === 3) t += n.data; return t.replace(/\s+/g, ' ').trim(); };
  const cls = (el) => [...el.classList].filter((c) => !/^__/.test(c) && !/\d{2,}|^(css|sc)-|^(level|iedit|author|status|type|format|category|tag|hentry|menu-top-first|menu-top-last|opensub|toplevel_page|menu-icon)/.test(c)).sort().slice(0, 6).map((c) => '.' + c).join('');
  const attrs = (el) => (el.disabled || el.getAttribute('aria-disabled') === 'true' ? '[off]' : '') + (el.checked ? '[checked]' : '') + ['aria-selected', 'aria-checked', 'aria-pressed', 'aria-current', 'data-active'].map((a) => { const v = el.getAttribute(a); return v && v !== 'false' ? `[${a}=${v}]` : ''; }).join('');
  const id = (el) => (el.id && !/\d/.test(el.id) ? '#' + el.id : '');
  const one = (el) => el.tagName.toLowerCase() + (el.type && el.tagName === 'INPUT' ? `[${el.type}]` : '') + cls(el) + attrs(el);
  function name(el, depth = 3) {
    const out = [one(el)];
    let e = el.parentElement;
    for (let i = 0; e && i < depth && e !== document.body; e = e.parentElement) {
      const c = cls(e);
      if (!c && !e.id) continue;
      out.unshift((id(e) || e.tagName.toLowerCase()) + c + attrs(e));
      if (e.id && id(e)) break;
      i++;
    }
    return out.join(' ');
  }
  /* The parts of an element that carry a colour the reader needs: text, icons, dashicons, masks. */
  function parts(root) {
    const out = [];
    const visit = (el, top) => {
      if (el.matches?.(SKIP)) return;
      if (!top && el.matches?.(INTERACTIVE)) return; // measured on its own
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || /^rect\(/.test(s.clip) || /inset\((50|100)%/.test(s.clipPath)) return;
      const r = el.getBoundingClientRect();
      if (el instanceof SVGElement) { if (el.tagName === 'svg' && r.width > 4) out.push({ el, kind: 'svg' }); return; }
      if (words(el) && /[\p{L}\p{N}]/u.test(words(el)) && s.fontSize !== '0px') out.push({ el, kind: 'text' });
      if ((el.tagName === 'INPUT' && !/checkbox|radio|range|color|file|image/.test(el.type) && (el.value || el.placeholder)) || (el.tagName === 'SELECT' && el.value !== undefined) || (el.tagName === 'TEXTAREA' && el.value)) out.push({ el, kind: el.value ? 'text' : 'placeholder' });
      const box = el.matches('input[type=checkbox],input[type=radio]');
      for (const p of box && !el.checked && !el.indeterminate ? [] : ['::before', '::after']) {
        const b = getComputedStyle(el, p);
        if (b.content === 'none' || b.content === 'normal' || b.display === 'none') continue;
        if (b.maskImage !== 'none' || b.webkitMaskImage !== 'none') { out.push({ el, kind: 'mask', pseudo: p }); continue; }
        const t = b.content.replace(/^"|"$/g, '');
        if (t && !/^\s*$/.test(t) && parseFloat(b.fontSize) > 0 && !/^(url|counter|attr)/.test(t)) out.push({ el, kind: /[\uE000-\uF8FF]/.test(t) || t.length <= 2 ? 'glyph' : 'text', pseudo: p });
      }
      if ((s.maskImage !== 'none' || s.webkitMaskImage !== 'none') && !el.children.length && parse(s.backgroundColor)[3] > 0.1) out.push({ el, kind: 'mask' });
      for (const c of el.children) visit(c, false);
    };
    visit(root, true);
    return out.slice(0, 14);
  }
  const contrast = (p, off) => {
    const { el, kind, pseudo } = p, s = cs(el, pseudo);
    const o = opacity(el) * (pseudo ? +s.opacity : 1);
    if (o < 0.05) return null;
    let fg, bg;
    if (kind === 'mask') { fg = parse(s.backgroundColor); bg = behind(pseudo ? el : el.parentElement); if (fg[3] < 0.05 && s.backgroundImage !== 'none') return null; }
    else {
      bg = behind(el);
      fg = parse(kind === 'placeholder' ? getComputedStyle(el, '::placeholder').color : s.color);
      if (kind === 'svg') {
        // Icons draw with currentColor; a logo with its own colours is not measured.
        const shape = el.querySelector('path,circle,rect,line,polyline,polygon,use') || el, q = getComputedStyle(shape);
        const pick = q.stroke !== 'none' ? q.stroke : q.fill;
        if (pick === 'none' || /^url/.test(pick)) return null;
        fg = parse(pick);
        if (hex(fg) !== hex(parse(s.color)) && el.querySelectorAll('[fill^="#"],[stroke^="#"],[style*="fill"],lineargradient,linearGradient').length) return null;
      } else if (s.webkitTextFillColor && parse(s.webkitTextFillColor)[3] < 0.05) return null;
      if (pseudo && s.backgroundColor && parse(s.backgroundColor)[3] > 0.05) bg = bg.map((b) => over(parse(s.backgroundColor), b));
    }
    // An icon sits in the middle of its gradient tile; text runs over all of it.
    if (bg.length > 1 && kind !== 'text' && kind !== 'placeholder') bg = [bg.reduce((a, b) => [a[0] + b[0] / bg.length, a[1] + b[1] / bg.length, a[2] + b[2] / bg.length, 1], [0, 0, 0, 1])];
    let worst = 99, wf, wb;
    for (const b of bg) {
      const f = over([fg[0], fg[1], fg[2], fg[3]], b);
      // Opacity of the whole control fades text and plate together towards what is behind it.
      const r = o < 0.999 ? (() => { const out = behind(faded(el)); const base = out[0]; return [over([...f.slice(0, 3), o], base), over([...b.slice(0, 3), o], base)]; })() : [f, b];
      const q = ratio(r[0], r[1]);
      if (q < worst) { worst = q; wf = r[0]; wb = r[1]; }
    }
    const size = parseFloat(s.fontSize), bold = +s.fontWeight >= 600;
    const icon = kind === 'svg' || kind === 'mask' || kind === 'glyph';
    const need = off ? 2 : icon || size >= 24 || bold ? 3 : 4.5;
    return { r: worst, need, fg: wf, bg: wb };
  };
  const faded = (el) => { let last = el; for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (+cs(e).opacity < 1) last = e; return last.parentElement; };

  /* ── states ── */
  let marked = [];
  const clear = () => { for (const [e, c] of marked) e.classList.remove(...c); marked = []; };
  const add = (e, list) => { const c = list.filter((x) => !e.classList.contains(x)); if (c.length) { e.classList.add(...c); marked.push([e, c]); } };
  function put(els, state) {
    clear();
    const own = STATES[state].filter((x) => !x.includes('@')), up = STATES[state].filter((x) => x.includes('@')).map((x) => x.split('@')[0]);
    for (const el of els) {
      if (own.length) add(el, own);
      if (up.length) for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { add(e, up); if (e.matches('#adminmenu li.wp-has-submenu') && up.includes('__h')) add(e, ['opensub']); if (e.matches('#wpadminbar li.menupop') && up.includes('__h')) add(e, ['hover']); }
      if (own.includes('__h') && el.parentElement?.matches('#adminmenu li')) add(el.parentElement, ['opensub']);
    }
  }

  const sheets = new WeakSet();
  function rewrite(list) {
    for (const r of list) {
      if (r.selectorText && /:(hover|focus|active)/.test(r.selectorText)) {
        let t = r.selectorText;
        for (const [a, b] of PSEUDO) t = t.replace(a, b);
        try { r.selectorText = t; } catch { /* keep */ }
      }
      if (r.cssRules?.length) rewrite(r.cssRules);
    }
  }
  function prepare() {
    for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) {
      if (sheets.has(s)) continue;
      let list;
      try { list = s.cssRules; } catch { continue; }
      sheets.add(s);
      rewrite(list);
    }
  }

  const schemes = {};
  let own = null;
  async function scheme(name, urls) {
    const link = document.getElementById('colors-css');
    if (own === null) { own = [...document.body.classList].find((c) => c.startsWith('admin-color-'))?.slice(12) || 'fresh'; if (link) { schemes.link = link; link.media = 'not all'; } }
    if (!schemes[name]) {
      const el = document.createElement('style');
      el.dataset.scheme = name;
      el.textContent = urls[name] ? await (await fetch(urls[name])).text() : '';
      const at = schemes.link || document.querySelector('link[id^="flxa-"]') || document.head.lastElementChild;
      at.before(el);
      schemes[name] = el;
      prepare();
    }
    for (const [k, el] of Object.entries(schemes)) if (k !== 'link') el.media = k === name ? 'all' : 'not all';
    for (const c of [...document.body.classList]) if (c.startsWith('admin-color-')) document.body.classList.remove(c);
    document.body.classList.add('admin-color-' + name);
  }
  async function mode(dark) {
    const h = document.documentElement;
    await new Promise((r) => setTimeout(r)); // the guard first sees our own class changes, still in the old mode
    // The panel's own switch: it also turns the screens with a theme of their own (chat, Tasks).
    if (window.FLXA_APPLY_MODE) window.FLXA_APPLY_MODE(dark ? 'dark' : 'light');
    if (h.classList.contains('flxa-html')) h.classList.toggle('flxa-dark', dark);
    // React screens repaint after the class changes, and the panel's dark guard runs 250 ms later.
    await new Promise((r) => setTimeout(r, 420));
    await new Promise((r) => requestIdleCallback(r, { timeout: 1500 }));
    await new Promise((r) => setTimeout(r, 120));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    prepare();
  }

  function collect(scope, max = 2) {
    // Closed submenus open while they are listed.
    const lis = [...document.querySelectorAll('#adminmenu li.wp-has-submenu')], bar = [...document.querySelectorAll('#wpadminbar li.menupop')];
    if (scope === 'shell') { lis.forEach((l) => l.classList.add('opensub')); bar.forEach((l) => l.classList.add('hover')); }
    const roots = scope === 'shell' ? document.querySelectorAll('#adminmenu, #adminmenuwrap, #wpadminbar, #flxa-gfly, .flxa-bottom, #flxa-bottom') : [document.body];
    const inShell = (el) => el.closest('#adminmenumain, #wpadminbar, #flxa-gfly, .flxa-bottom, #flxa-bottom');
    const seen = new Map(), items = [], done = new Set();
    for (const root of roots) for (const el of root.querySelectorAll(INTERACTIVE)) {
      if (done.has(el) || el.closest(SKIP) || (scope !== 'shell' && inShell(el)) || shown(el) === false) continue;
      done.add(el);
      const n = name(el), k = seen.get(n) || 0;
      if (k >= max) continue;
      seen.set(n, k + 1);
      items.push({ el, name: n, off: el.matches(':disabled,[aria-disabled=true],.disabled,.button-disabled,.tablenav-pages-navspan') || !!el.closest('fieldset:disabled'), parts: parts(el) });
    }
    const texts = [], tseen = new Map();
    if (scope !== 'shell') {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const el = walk.currentNode.parentElement;
        if (!el || !/[\p{L}\p{N}]/u.test(walk.currentNode.data) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(el.tagName) || done.has(el) || el.closest(SKIP) || inShell(el) || el instanceof SVGElement) continue;
        if (el.closest('a[href],button,[role=button],[role=tab],[role=option],[role=menuitem]') || shown(el) === false) continue;
        done.add(el);
        const n = name(el), k = tseen.get(n) || 0;
        if (k >= max) continue;
        tseen.set(n, k + 1);
        texts.push({ el, name: n, off: false, parts: [{ el, kind: 'text' }] });
      }
    }
    if (scope === 'shell') { lis.forEach((l) => l.classList.remove('opensub')); bar.forEach((l) => l.classList.remove('hover')); }
    return { items, texts };
  }

  const ring = (el) => {
    const s = cs(el);
    const out = [];
    if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1) out.push(parse(s.outlineColor));
    if (s.boxShadow !== 'none') for (const m of s.boxShadow.split(/,(?![^(]*\))/)) { const c = m.match(COLORS), n = m.replace(COLORS, '').match(/-?[\d.]+px/g) || []; if (c && (parseFloat(n[3]) >= 1 || parseFloat(n[0]) || parseFloat(n[1]))) out.push(parse(c[0])); }
    return out;
  };
  const key = (el) => { const s = cs(el); return { ring: s.outlineStyle + s.outlineWidth + s.outlineColor + s.boxShadow, bg: s.backgroundColor + s.backgroundImage, border: s.borderTopColor + s.borderBottomColor + s.borderTopWidth, color: s.color, deco: s.textDecorationLine + s.textDecorationThickness }; };

  async function run(scope, cfg) {
    prepare();
    document.activeElement?.blur?.(); // a page that focuses its first field would hide the difference
    if (!document.getElementById('__still')) {
      const slow = [];
      document.documentElement.classList.add('__audit');
      const st = document.createElement('style');
      st.id = '__still';
      st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}';
      run.slow = slow;
      run.still = st;
    }
    const { items, texts } = collect(scope, cfg.max);
    const found = new Map();
    let checks = 0;
    const report = (kind, state, item, part, combo, value, extra) => {
      const k = [kind, item.name, state, part].join(' | ');
      const f = found.get(k) || found.set(k, { kind, name: item.name, state, part, text: (item.el.textContent || item.el.value || '').replace(/\s+/g, ' ').trim().slice(0, 40), combos: [], worst: null }).get(k);
      f.combos.push(combo);
      if (!f.worst || value < f.worst.value) f.worst = { value: +value.toFixed(2), combo, ...extra };
    };
    // How long colours take to change, before motion is switched off.
    if (run.still && !run.still.isConnected) {
      fresh();
      for (const it of items) {
        const s = cs(it.el), props = s.transitionProperty.split(', '), d = s.transitionDuration.split(', ').map(parseFloat);
        const t = Math.max(0, ...props.map((p, i) => (/^(all|color|background|background-color|border-color|border|box-shadow|filter)$/.test(p) ? d[i % d.length] : 0)));
        if (t > 0.2) report('slow', 'hover', it, 'transition', '*', -t, { note: `${Math.round(t * 1000)} ms` });
      }
      document.head.append(run.still);
    }
    const els = items.map((i) => i.el);
    for (const m of cfg.modes) {
      await mode(m === 'dark');
      // The panel's dark guard repaints light boxes; a button filled with a light accent is not one of them.
      if (m === 'dark') for (const el of document.querySelectorAll('#wpbody [style*="background-color"]')) {
        const set = el.style.getPropertyValue('background-color');
        if (!/^var\(--flxa-surface/.test(set) || !shown(el)) continue;
        checks++;
        el.style.removeProperty('background-color');
        const c = parse(getComputedStyle(el).backgroundColor);
        el.style.setProperty('background-color', set, 'important');
        if (oklab(c).C > 0.09) report('lost', 'normal', { el, name: name(el) }, 'fill', m, 0, { fg: hex(c), bg: hex(parse(getComputedStyle(el).backgroundColor)) });
      }
      for (const sc of cfg.schemes) {
        await scheme(sc, cfg.urls);
        const combo = `${m}/${sc}`, base = new Map();
        for (const state of Object.keys(STATES)) {
          put(els, state);
          fresh();
          for (const it of state === 'normal' ? [...items, ...texts] : items) {
            const { el } = it;
            if (!el.isConnected) continue;
            for (const p of it.parts) {
              if (!p.el.isConnected || !p.el.getClientRects().length) continue; // closed in this state
              const c = contrast(p, it.off);
              if (!c) continue;
              checks++;
              if (c.r < c.need - 0.05) report('contrast', state, it, p.kind + (p.pseudo || '') + (p.el === el ? '' : ' ' + one(p.el)), combo, c.r, { need: c.need, fg: hex(c.fg), bg: hex(c.bg) });
            }
            if (!els.includes(el) || !el.getClientRects().length) continue;
            const bg = behind(el)[0], fg = parse(cs(el).color), r = el.getBoundingClientRect(), k = key(el);
            if (state === 'normal') { base.set(el, { bg, fg, w: r.width, h: r.height, k, lab: oklab(bg), flab: oklab(over(fg, bg)) }); continue; }
            const b = base.get(el);
            if (!b || !b.w) continue;
            if ((state === 'hover' || state === 'active') && !it.off) {
              const n = oklab(bg), f = oklab(over(fg, bg)), d = Math.abs(n.L - b.lab.L);
              checks++;
              if (d > 0.2) report(n.L < 0.32 && b.lab.L > n.L ? 'black' : 'jump', state, it, 'background', combo, -d, { fg: hex(b.bg), bg: hex(bg) });
              if (b.flab.C > 0.06 && f.C < 0.025 && f.L < 0.3 && d < 0.2 && m === 'light') report('black', state, it, 'text', combo, -Math.abs(f.L - b.flab.L), { fg: hex(b.fg), bg: hex(fg) });
              if (state === 'hover' && (Math.abs(r.width - b.w) > 0.6 || Math.abs(r.height - b.h) > 0.6)) report('shift', state, it, 'size', combo, -Math.max(Math.abs(r.width - b.w), Math.abs(r.height - b.h)), { note: `${b.w.toFixed(1)}x${b.h.toFixed(1)} > ${r.width.toFixed(1)}x${r.height.toFixed(1)}` });
            }
            if (state === 'focus' && !it.off && !el.matches('tr,.wp-menu-separator') && el.tabIndex >= 0) {
              checks++;
              const around = behind(el.parentElement)[0];
              let best = 0;
              // A fill or a border is enough when the change itself is strong; a ring is measured against both sides.
              if (k.ring !== b.k.ring) for (const c of ring(el)) best = Math.max(best, ratio(over(c, around), around), c[3] === 1 || c[3] > 0.3 ? ratio(over(c, bg), bg) : 0);
              if (k.border !== b.k.border && parseFloat(cs(el).borderTopWidth) >= 1) best = Math.max(best, ratio(over(parse(cs(el).borderTopColor), around), around));
              if (k.bg !== b.k.bg) best = Math.max(best, ratio(bg, b.bg));
              // Rings drawn on a child or a label (switches, search boxes) count too.
              if (best < 3) for (const q of [el.nextElementSibling, el.firstElementChild, el.parentElement, el.parentElement?.parentElement, el.parentElement?.parentElement?.parentElement]) if (q && q.nodeType === 1) for (const c of ring(q)) if (c[3] > 0.05) best = Math.max(best, ratio(over(c, behind(q.parentElement)[0]), behind(q.parentElement)[0]));
              if (best < 2.95) report('focus', state, it, best < 1.05 ? 'none' : 'weak', combo, best, {});
            }
          }
        }
        clear();
      }
    }
    return { checks, elements: items.length + texts.length, found: [...found.values()] };
  }
  /* Contrast of elements as they are right now (the real mouse is on one of them). */
  function read(els) {
    fresh();
    const found = [];
    let checks = 0;
    for (const el of els) for (const p of parts(el)) {
      const c = contrast(p, false);
      if (!c) continue;
      checks++;
      if (c.r < c.need - 0.05) found.push({ kind: 'contrast', name: name(el), state: 'mouse', part: p.kind + (p.pseudo || ''), text: el.textContent.trim().slice(0, 40), worst: { value: +c.r.toFixed(2), need: c.need, fg: hex(c.fg), bg: hex(c.bg) } });
    }
    return { checks, found };
  }
  window.__theme = { run, read, scheme, mode, prepare, put, clear, collect };
})();
