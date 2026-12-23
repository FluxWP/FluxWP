// Quality gates of the page sections, measured in a browser on the pages showcase.php makes. See README.md.
// node tools/tests/sections/gates.mjs --url http://127.0.0.1:8906 [--only overflow,contrast] [--shots DIR]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { chromium } = process.env.KIT ? createRequire(process.env.KIT + '/node/package.json')('playwright') : await import('playwright');
const { values: o } = parseArgs({ options: { url: { type: 'string' }, only: { type: 'string' }, shots: { type: 'string' }, top: { type: 'string', default: '12' } } });
if (!o.url) { console.error('Usage: gates.mjs --url URL [--only name,name] [--shots DIR] [--top 12]'); process.exit(2); }
const only = o.only ? new Set(o.only.split(',')) : null, on = (n) => !only || only.has(n);
const measure = readFileSync(new URL('./measure.js', import.meta.url), 'utf8');
const plugin = new URL('../../../plugins/flx-blocks/', import.meta.url).pathname;
const host = new URL(o.url).hostname;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, proxy: { server: 'http://127.0.0.1:9', bypass: host } });
let bad = 0, checks = 0;
const report = (name, list) => {
  checks++;
  const n = [...new Set(list)];
  if (!n.length) { console.log(`ok    ${name}`); return; }
  bad++;
  console.log(`FAIL  ${name}: ${n.length}`);
  for (const l of n.slice(0, +o.top)) console.log('        ' + l);
};
const open = async (slug, opt = {}) => {
  const c = await browser.newContext({ viewport: { width: opt.w || 1360, height: opt.h || 900 }, colorScheme: opt.dark ? 'dark' : 'light', reducedMotion: opt.motion ? 'no-preference' : 'reduce', javaScriptEnabled: opt.js !== false, bypassCSP: true });
  const p = await c.newPage();
  p.setDefaultTimeout(90000);
  p.flxErrors = [];
  p.on('pageerror', (e) => p.flxErrors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_PROXY|ERR_CONNECTION|Failed to load resource/.test(m.text())) p.flxErrors.push(m.text()); });
  // Flux Forms shows script errors of the page in a floating badge of its own.
  await p.addInitScript(() => new MutationObserver(() => document.getElementById('efb-error-badge')?.remove()).observe(document, { childList: true, subtree: true }));
  if (opt.before) await p.addInitScript(opt.before);
  await p.goto(`${o.url}/sections-${slug}/`, { waitUntil: 'load', timeout: 90000 });
  if (opt.rtl) await p.evaluate(() => { document.documentElement.dir = 'rtl'; document.body.classList.add('rtl'); });
  if (opt.js !== false && !opt.raw) {
    // Lazy pictures, and a page that is not covered by banners of other packages.
    await p.addStyleTag({ content: 'body>[id*=chat],body>[class*=chat],body>[class*=cookie],body>[class*=fab],[class*=oneri]{display:none!important}' });
    await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.complete || new Promise((r) => (i.onload = i.onerror = r)))); });
  }
  if (opt.js !== false) await p.evaluate(measure);
  p.done = () => c.close();
  return p;
};
const run = (p, fn, ...a) => p.evaluate(([f, x]) => window.flxGate[f](...x), [fn, a]);

/* File sizes */
if (on('size')) {
  const dir = plugin + 'build/sections/', out = [], limit = (f) => (f === '_base.css' ? 5120 : f.endsWith('.css') ? 2560 : 3072);
  for (const f of readdirSync(dir)) { const s = statSync(dir + f).size; if (s > limit(f)) out.push(`${f} ${s} > ${limit(f)} bytes`); }
  const ed = statSync(plugin + 'build/sections-editor.js').size;
  if (ed > 61440) out.push(`sections-editor.js ${ed} > 61440 bytes`);
  report('size: files are within their budget', out);
}

/* Layout at every width */
if (on('overflow')) {
  for (const [slug, widths] of [['showcase', [320, 390, 768, 1024, 1360, 1920]], ['long', [320, 390, 768, 1024, 1360]], ['bare', [320, 1360]], ['home', [320, 390, 768, 1024, 1360, 1920]]]) {
    const p = await open(slug, { w: 1360 });
    for (const w of widths) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(150); report(`overflow: ${slug} at ${w}px`, await run(p, 'overflow')); }
    await p.done();
  }
  const p = await open('rtl', { rtl: true });
  for (const w of [320, 390, 1024, 1360]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(150); report(`overflow: right to left at ${w}px`, await run(p, 'overflow')); }
  await p.done();
}

/* Structure */
if (on('html')) {
  for (const slug of ['showcase', 'home', 'long', 'bare', 'rtl']) {
    const p = await open(slug);
    report(`html: ${slug}: one H1, no level skipped`, await run(p, 'headings'));
    report(`html: ${slug}: names, alt texts, ids, nesting`, await run(p, 'html'));
    if (slug === 'home' || slug === 'showcase') report(`html: ${slug}: length of lines`, await run(p, 'lines'));
    report(`html: ${slug}: no script errors`, p.flxErrors);
    await p.done();
  }
}

/* A type looks the same alone and beside every other type: no stylesheet reaches into another section */
if (on('styles')) {
  const shape = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.flx-s')].map((s) => {
    const first = s.firstElementChild, o = first?.getBoundingClientRect();
    const key = [...s.classList].filter((c) => /^flx-(s|look)-/.test(c)).join(' ');
    return [key, first ? [...first.querySelectorAll('*')].filter((e) => !e.closest('svg,form,style,script,wbr,.efb,.flx-crumbs') && e.offsetParent).map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [e.className || e.tagName, Math.round(r.left - o.left), Math.round(r.top - o.top), Math.round(r.width), Math.round(r.height), c.borderRadius, c.fontSize, c.textAlign].join(' '); }) : []];
  }).reverse()));
  for (const w of [1360, 390]) {
    const p = await open('showcase', { w }), together = await shape(p), out = [];
    for (const slug of readdirSync(plugin + 'sections').filter((d) => existsSync(plugin + `sections/${d}/section.php`))) {
      const q = await open(slug, { w });
      for (const [key, rows] of Object.entries(await shape(q))) { const i = rows.findIndex((r, n) => r !== together[key]?.[n]); if (i >= 0) out.push(`${key}: “${rows[i]}” becomes “${together[key]?.[i]}”`); }
      await q.done();
    }
    report(`styles: a type alone and with all others at ${w}px`, out); await p.done();
  }
}

/* Touch */
if (on('touch')) {
  for (const slug of ['showcase', 'home', 'bare']) { const p = await open(slug, { w: 390, h: 844 }); report(`touch: ${slug}: controls are at least 44px at 390px`, await run(p, 'touch')); await p.done(); }
}

/* Contrast: flat grounds from the styles, texts on pictures from a screenshot with the letters taken away */
if (on('contrast')) {
  const lab = await (await browser.newContext()).newPage();
  for (const dark of [false, true]) for (const w of [1360, 390]) {
    const p = await open('showcase', { w, dark });
    report(`contrast: ${dark ? 'dark' : 'light'} at ${w}px`, await run(p, 'contrast'));
    const rows = await run(p, 'pictures'), out = [];
    await p.addStyleTag({ content: '.flx-s *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.flx-s svg{visibility:hidden}' });
    const all = p.locator('.flx-s');
    for (const s of rows) {
      const shot = (await all.nth(s.i).screenshot({ animations: 'disabled' })).toString('base64');
      out.push(...await lab.evaluate(async ({ shot, rows }) => {
        const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob());
        const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0);
        const lum = (r, g, b) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const bad = [];
        for (const t of rows) {
          const x = Math.max(0, Math.round(t.x)), y = Math.max(0, Math.round(t.y)), w = Math.min(Math.round(t.w), bmp.width - x), h = Math.min(Math.round(t.h), bmp.height - y);
          if (w < 2 || h < 2) continue;
          const d = c.getImageData(x, y, w, h).data, l = lum(...t.color), v = [];
          for (let i = 0; i < d.length; i += 4 * 7) { const g = lum(d[i], d[i + 1], d[i + 2]); v.push((Math.max(l, g) + 0.05) / (Math.min(l, g) + 0.05)); }
          v.sort((a, b) => a - b);
          const worst = v[Math.floor(v.length * 0.05)];
          if (worst < t.need - 0.05) bad.push(`${t.name} ${worst.toFixed(2)}`);
        }
        return bad;
      }, { shot, rows: s.rows }));
    }
    report(`contrast: ${dark ? 'dark' : 'light'} at ${w}px, on ${rows.length} pictures`, out);
    await p.done();
  }
}

/* Movement */
if (on('motion')) {
  for (const w of [390, 1360]) {
    const p = await open('home', { w, raw: true, motion: true, before: () => { window.flxShift = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.flxShift += e.value; }).observe({ type: 'layout-shift', buffered: true }); } });
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); } });
    await p.waitForTimeout(400);
    const cls = await p.evaluate(() => window.flxShift);
    report(`motion: layout shift of the home page at ${w}px is ${cls.toFixed(4)}`, cls < 0.02 ? [] : [`${cls} ≥ 0.02`]);
    await p.done();
  }
  let p = await open('showcase', { motion: true });
  report('motion: transitions take 200 ms or less', await run(p, 'slow'));
  await p.done();
  p = await open('hero-slider');
  const at = () => p.evaluate(() => [...document.querySelectorAll('.flx-s')].map((s) => Math.round(s.querySelector('ul,ol')?.scrollLeft || 0)).join());
  const first = await at();
  await p.waitForTimeout(9000);
  report('motion: the slider rests when the visitor wants less motion', [...(await run(p, 'motion')), ...(first === (await at()) ? [] : ['it moved by itself'])]);
  await p.done();
}

/* Keyboard */
if (on('keyboard')) {
  for (const slug of ['home', 'contact', 'bank', 'hero-slider', 'faq']) {
    const p = await open(slug), out = [];
    const all = await p.evaluate(() => [...document.querySelectorAll('.flx-s a[href],.flx-s button,.flx-s summary')].filter((e) => e.checkVisibility() && !e.disabled && e.tabIndex >= 0 && !e.closest('form,[inert],details:not([open]) > :not(summary)')).length);
    await p.evaluate(() => { const b = document.querySelector('.flx-s'); b.tabIndex = -1; b.focus(); });
    const seen = new Set();
    for (let i = 0; i < all + 60; i++) {
      await p.keyboard.press('Tab');
      const r = await p.evaluate(() => { const e = document.activeElement; if (!e || !e.closest('.flx-s')) return e && e !== document.body ? 'out' : 'none'; e.dataset.flxTab ??= String((window.flxN = (window.flxN || 0) + 1)); const c = getComputedStyle(e), a = getComputedStyle(e, '::after'); const ring = (x) => (x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) >= 2) || /\d+px/.test(x.boxShadow === 'none' ? '' : x.boxShadow); const b = e.getBoundingClientRect(); return { n: e.dataset.flxTab, form: !!e.closest('form,.efb'), ring: ring(c) || ring(a) || [...(e.closest('li,article,div')?.children || [])].some((x) => ring(getComputedStyle(x))) || ring(getComputedStyle(e.closest('li,article') || e)), view: b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth, name: e.className + ' “' + (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 30) + '”' }; });
      if (r === 'out') break;
      if (r === 'none' || r.form) continue;
      seen.add(r.n);
      if (!r.ring) out.push(`no focus ring: ${r.name}`);
      if (!r.view) out.push(`focus is off screen: ${r.name}`);
    }
    if (seen.size < all) out.push(`${seen.size} of ${all} controls were reached`);
    report(`keyboard: ${slug}: ${seen.size} controls`, out);
    await p.done();
  }
}

/* What needs a click */
if (on('clicks')) {
  let p = await open('faq'), out = [];
  const d = p.locator('.flx-s details').nth(1);
  await d.locator('summary').click(); if (!(await d.evaluate((e) => e.open))) out.push('an answer does not open');
  report('clicks: questions', out); await p.done();

  p = await open('hero-slider', { motion: true }); out = [];
  const s = p.locator('.flx-s').first(), rail = s.locator('.flx-slides__track'), left = () => rail.evaluate((e) => Math.abs(Math.round(e.scrollLeft)));
  const buttons = s.locator('button'); const n = await buttons.count();
  if (n < 2) out.push('no buttons'); else {
    const a = await left(); await buttons.nth(n - 1).click(); await p.waitForTimeout(1200); const b = await left(); if (a === b) out.push('next does not move the slides');
  }
  report(`clicks: slider (${n} buttons)`, out.concat(p.flxErrors)); await p.done();

  for (const [slug, src] of [['split', /^https:\/\/www\.youtube-nocookie\.com\/embed\//], ['contact', /^https:\/\/www\.google\.com\/maps\?/]]) {
    p = await open(slug); out = [];
    const v = p.locator('.flx-s [data-flx-video]').first(), frames = () => p.locator('.flx-s iframe').count();
    if (!(await v.count())) out.push('nothing to click'); else {
      if (await frames()) out.push('a frame is loaded before the click');
      await v.click(); await p.waitForTimeout(300);
      const f = (await frames()) ? await p.locator('.flx-s iframe').first().getAttribute('src') : '';
      if (!src.test(f || '')) out.push('it does not open: ' + f);
      if (!(await p.evaluate(() => document.activeElement?.tagName === 'IFRAME'))) out.push('the focus is lost');
    }
    report(`clicks: ${slug}: another site is asked only after a click`, out); await p.done();
  }

  p = await open('bank', { before: () => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.flxCopied = t; } } }); } }); out = [];
  await p.locator('.flx-s button').first().click(); await p.waitForTimeout(300);
  const t = await p.evaluate(() => window.flxCopied || ''); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,}$/.test(t)) out.push('copied: ' + t);
  report('clicks: the account number is copied without spaces', out); await p.done();
}

/* Without scripts */
if (on('nojs')) {
  for (const slug of ['home', 'hero-slider', 'faq', 'split', 'contact', 'bank']) {
    const p = await open(slug, { js: false });
    report(`nojs: ${slug}: everything is there`, await p.evaluate(measure).then(() => run(p, 'hidden')));
    await p.done();
  }
}

/* Hostile data */
if (on('attack')) {
  const p = await open('attack', { before: () => { window.flxHacked = undefined; } }), out = [];
  await p.waitForTimeout(800);
  out.push(...await p.evaluate(() => {
    const bad = [];
    if (window.flxHacked) bad.push('a script ran');
    const n = document.querySelectorAll('.flx-s').length; if (n < 10) bad.push(`only ${n} sections were drawn`);
    if (getComputedStyle(document.body).display === 'none') bad.push('the page is hidden');
    for (const e of document.querySelectorAll('.flx-s, .flx-s *')) {
      for (const a of e.attributes) { if (/^on/i.test(a.name)) bad.push(`${e.tagName} ${a.name}`); if (/^(href|src|action|formaction|data-flx-video|data-src|poster)$/.test(a.name) && /^\s*(javascript|data|vbscript):/i.test(a.value) && !/^data:image\/(gif|svg|png)/.test(a.value)) bad.push(`${e.tagName} ${a.name}=${a.value.slice(0, 40)}`); if (a.name === 'style' && /fixed|url\(|[<>]/.test(a.value)) bad.push(`style ${a.value.slice(0, 60)}`); }
      if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED)$/.test(e.tagName) && !e.closest('form,.efb') && !(e.tagName === 'STYLE' && e.closest('.flx-s-site-header,.flx-s-site-footer'))) bad.push(e.tagName); // WordPress prints the style of the menu's layout there.
    }
    if (document.body.textContent.length > 400000) bad.push(`the page has ${document.body.textContent.length} characters`);
    return bad;
  }));
  report('attack: hostile attributes are harmless', out); await p.done();
}

/* Pictures for the eye */
if (o.shots) {
  mkdirSync(o.shots, { recursive: true });
  for (const slug of ['showcase', 'home']) for (const w of [1360, 390]) {
    const p = await open(slug, { w, h: w > 700 ? 900 : 844 });
    if (slug === 'home') await p.screenshot({ path: path.join(o.shots, `home-${w}.png`), fullPage: true });
    else { // One picture per type: a page of 235 sections is taller than a picture can be.
      const types = readdirSync(plugin + 'sections').filter((d) => existsSync(plugin + `sections/${d}/section.php`));
      for (const t of types) { await p.goto(`${o.url}/sections-${t}/`, { waitUntil: 'load' }); await p.addStyleTag({ content: 'header.wp-block-template-part,footer.wp-block-template-part,body>[class*=chat],body>[id*=chat],body>[class*=cookie],[class*=oneri]{display:none!important}' }); await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.complete || new Promise((r) => (i.onload = i.onerror = r)))); }); await p.screenshot({ path: path.join(o.shots, `${t}-${w}.png`), fullPage: true }); }
    }
    await p.done();
  }
  console.log(`pictures: ${o.shots}`);
}

await browser.close();
console.log(bad ? `${bad} of ${checks} gates FAILED` : `${checks} gates passed`);
process.exit(bad ? 1 : 0);
