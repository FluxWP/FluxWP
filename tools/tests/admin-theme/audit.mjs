// Contrast and hover audit of the whole admin panel: every WordPress colour scheme x Flux accents x light/dark.
// node tools/tests/admin-theme/audit.mjs --url http://127.0.0.1:8903 --path /abs/wordpress [options]   (see README.md)
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({
  options: {
    url: { type: 'string' },
    path: { type: 'string' },
    only: { type: 'string', default: 'menu,core,flux,mouse' },
    accents: { type: 'string', default: '#1F2937,#1B7F4B,#2563EB,#EA580C,#FDE047' },
    schemes: { type: 'string', default: 'fresh,light,modern,blue,coffee,ectoplasm,midnight,ocean,sunrise' },
    'page-schemes': { type: 'string' },
    modes: { type: 'string', default: 'light,dark' },
    pages: { type: 'string' },
    skip: { type: 'string', default: '' },
    jobs: { type: 'string', default: '4' },
    out: { type: 'string' },
    top: { type: 'string', default: '60' },
    rtl: { type: 'boolean', default: false },
    strict: { type: 'boolean', default: false },
    'theme-off': { type: 'boolean', default: false },
  },
});
if (!o.url || !o.path) {
  console.error('Usage: audit.mjs --url URL --path WORDPRESS_ROOT [--only menu,core,flux,mouse] [--accents #hex,...] [--schemes a,b] [--modes light,dark] [--pages text,text] [--jobs 4] [--out DIR]');
  process.exit(2);
}
const base = new URL(o.url), only = new Set(o.only.split(',')), modes = o.modes.split(','), schemes = o.schemes.split(','), pageSchemes = (o['page-schemes'] || o.schemes).split(',');
const accents = o.accents.split(',');
const wanted = o.pages ? o.pages.split(',') : null, skip = o.skip ? o.skip.split(',') : [];
// Screens another team owns: findings that show up only there are listed apart and do not fail the run.
const known = JSON.parse(readFileSync(new URL('./known.json', import.meta.url), 'utf8')).map((k) => ({ ...k, re: new RegExp(k.page), sel: k.selector ? new RegExp(k.selector) : null, hits: 0 }));
const measure = readFileSync(new URL('./measure.js', import.meta.url), 'utf8');
const wp = (...a) => execFileSync(process.env.WP_CLI || 'wp', ['--path=' + o.path, '--skip-plugins', '--skip-themes', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const urls = Object.fromEntries(schemes.concat(pageSchemes).map((s) => [s, s === 'fresh' ? '' : `/wp-admin/css/colors/${s}/colors${o.rtl ? '-rtl' : ''}.min.css`]));

/* Core screens. `open` brings hidden parts on screen (help, quick edit, dialogs). Nothing is saved. */
const click = (sel, wait = 500) => async (p) => { await p.evaluate(() => document.querySelector('.flxa-ntc-peek')?.remove()); await p.locator(sel).first().click({ timeout: 4000 }); await p.waitForTimeout(wait); };
const CORE = [
  ['index.php'],
  ['index.php', 'options', click('#show-settings-link')],
  ['index.php', 'help', click('#contextual-help-link')],
  ['edit.php'],
  ['edit.php', 'quick edit', async (p) => { await p.locator('#the-list tr').first().hover(); await p.locator('.editinline').first().click({ force: true }); await p.waitForTimeout(400); }],
  ['edit.php?post_type=page'],
  ['edit-tags.php?taxonomy=category'],
  ['upload.php?mode=list'],
  ['upload.php?mode=grid'],
  ['upload.php?mode=grid', 'details', click('.attachment', 900)],
  ['media-new.php'],
  ['edit-comments.php'],
  ['themes.php'],
  ['themes.php', 'details', async (p) => { await p.locator('.theme-browser .theme:not(.add-new-theme)').first().click({ position: { x: 90, y: 60 }, timeout: 4000 }); await p.waitForTimeout(700); }],
  ['theme-install.php'],
  ['nav-menus.php'],
  ['widgets.php'],
  ['plugins.php'],
  ['plugin-install.php'],
  ['users.php'],
  ['user-new.php'],
  ['profile.php'],
  ['tools.php'],
  ['import.php'],
  ['export.php'],
  ['site-health.php'],
  ['site-health.php?tab=debug', 'open', click('.health-check-accordion-trigger')],
  ['export-personal-data.php'],
  ['options-general.php'],
  ['options-writing.php'],
  ['options-reading.php'],
  ['options-discussion.php'],
  ['options-media.php'],
  ['options-permalink.php'],
  ['options-privacy.php'],
  ['update-core.php'],
];
const CONTEXTS = [
  { name: 'open', w: 1360 },
  { name: 'folded', w: 1360, fold: true },
  { name: 'tablet', w: 800 },
  { name: 'phone', w: 390, h: 844, phone: true },
];

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, proxy: { server: 'http://127.0.0.1:9', bypass: base.hostname } });
const auth = await browser.newContext();
{
  const p = await auth.newPage();
  for (let left = 3; left; left--) try {
    await p.goto(new URL('/wp-login.php', base).href);
    await p.waitForTimeout(500); // the login page moves the focus 200 ms after loading
    await p.fill('#user_login', process.env.WP_ADMIN_USER || 'admin');
    await p.fill('#user_pass', process.env.WP_ADMIN_PASSWORD || 'admin');
    await Promise.all([p.waitForURL('**/wp-admin/**', { waitUntil: 'commit' }), p.click('#wp-submit')]);
    break;
  } catch (e) {
    if (left === 1) throw e;
  }
}
const state = await auth.storageState();
const adminUrl = (p) => new URL(/^https?:/.test(p) ? p : '/wp-admin/' + p.replace(/^\/?(wp-admin\/)?/, ''), base).href;

const probe = await auth.newPage();
await probe.goto(adminUrl('index.php'));
const links = await probe.evaluate(() => [...new Set([...document.querySelectorAll('#adminmenu a[href]')].map((a) => a.href.replace(/#.*$/, '')))].filter((h) => h.startsWith(location.origin)));
await probe.close();
const isFlux = (h) => /[?&]page=(flx|Emsfb|yti|fluxwp)/i.test(h);
const slug = (h) => h.replace(/^.*\/wp-admin\//, '');
const seenPage = new Set(), flux = [];
for (const h of links.filter(isFlux)) { const k = slug(h); if (!seenPage.has(k)) { seenPage.add(k); flux.push([k]); } }
const appPage = (flux.find(([h]) => /page=flx-chat\b/.test(h)) || flux.find(([h]) => /page=flx-tasks\b/.test(h)) || [])[0], tasksPage = (flux.find(([h]) => /page=flx-tasks\b/.test(h)) || [])[0];

const all = new Map(), notes = [];
let checks = 0, elements = 0;
function merge(r, where, accent) {
  checks += r.checks;
  elements += r.elements;
  for (const f of r.found) {
    const k = [f.kind, f.name, f.state, f.part].join(' | ');
    const e = all.get(k) || all.set(k, { ...f, combos: [], where: [], worst: null }).get(k);
    for (const c of f.combos) e.combos.push(`${accent}/${c}`);
    if (!e.where.includes(where)) e.where.push(where);
    if (!e.worst || f.worst.value < e.worst.value) e.worst = { ...f.worst, combo: `${accent}/${f.worst.combo}` };
  }
}
async function settle(p) {
  await p.waitForLoadState('load').catch(() => {});
  await p.waitForFunction(() => { const s = document.querySelector('.flx-screen'); return !s || (s.textContent.trim().length > 30 && !s.querySelector('.loading,.spin,.skel,.flx-skel,[aria-busy=true]')); }, null, { timeout: 9000 }).catch(() => {});
  await p.waitForTimeout(350);
}
async function open(ctx, href, w = 1360, h = 900) {
  const p = await ctx.newPage();
  await p.setViewportSize({ width: w, height: h });
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  const res = await p.goto(adminUrl(href), { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (!res || res.status() >= 400) {
    // A block theme has no Menus and Widgets screens; WordPress answers with an error page.
    if (!/^(nav-menus|widgets)\.php/.test(href)) notes.push(`${href}: HTTP ${res?.status()}`);
    await p.close();
    return null;
  }
  await settle(p);
  await p.addScriptTag({ content: measure });
  return p;
}
async function pool(jobs) {
  const queue = jobs.slice();
  await Promise.all(Array.from({ length: Math.min(+o.jobs, queue.length) }, async () => {
    const ctx = await browser.newContext({ storageState: state, viewport: { width: 1360, height: 900 } });
    while (queue.length) {
      const j = queue.shift();
      try { await j.run(ctx); } catch (e) { notes.push(`${j.name}: ${String(e.message).split('\n')[0].slice(0, 160)}`); }
    }
    await ctx.close();
  }));
}
const match = (n) => (!wanted || wanted.some((w) => n.includes(w))) && !skip.some((w) => n.includes(w));

const before = (() => { try { return wp('option', 'get', 'flxa_settings', '--format=json'); } catch { return '[]'; } })();
const settings = (extra) => { const s = JSON.parse(before); wp('option', 'update', 'flxa_settings', JSON.stringify({ ...(Array.isArray(s) ? {} : s), ...extra }), '--format=json'); };
const started = Date.now();
try {
  for (const accent of o['theme-off'] ? ['off'] : accents) {
    settings(o['theme-off'] ? { enabled: 0 } : { accent });
    const jobs = [];
    if (only.has('menu')) {
      for (const href of ['index.php', 'edit.php', 'options-general.php', 'admin.php?page=flxb-dashboard', appPage, tasksPage].filter(Boolean)) for (const c of CONTEXTS) {
        const name = `menu ${c.name} ${href}`;
        if (match(name)) jobs.push({ name, run: async (ctx) => {
          const p = await open(ctx, href, c.w, c.h);
          await p.evaluate(({ fold, phone }) => {
            if (fold) document.body.classList.add('folded');
            if (phone) document.querySelector('#wp-admin-bar-menu-toggle a')?.click();
          }, { fold: !!c.fold, phone: !!c.phone });
          await p.waitForTimeout(400);
          merge(await p.evaluate((cfg) => window.__theme.run('shell', cfg), { modes, schemes, urls, max: 1 }), name, accent);
          await p.close();
        } });
      }
    }
    const pages = [...(only.has('core') ? CORE : []), ...(only.has('flux') ? flux : [])];
    for (const [href, part, act] of pages) {
      const name = href + (part ? ` (${part})` : '');
      if (match(name)) jobs.push({ name, run: async (ctx) => {
        const p = await open(ctx, href);
        if (!p) return;
        if (act) await act(p);
        merge(await p.evaluate((cfg) => window.__theme.run('page', cfg), { modes, schemes: pageSchemes, urls, max: 2 }), name, accent);
        await p.close();
      } });
    }
    await pool(jobs);
    if (only.has('mouse')) await mouse(accent);
    console.error(`${accent}: ${jobs.length} views, ${all.size} findings so far, ${Math.round((Date.now() - started) / 1000)} s`);
  }
} finally {
  wp('option', 'update', 'flxa_settings', before, '--format=json');
}

/* The real mouse on the menu: WordPress adds "opensub" itself after a short rest (hoverIntent). */
async function mouse(accent) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 1360, height: 900 } });
  for (const fold of [false, true]) for (const href of ['edit.php', 'admin.php?page=flxb-dashboard']) {
    const p = await open(ctx, href);
    if (fold) await p.evaluate(() => document.body.classList.add('folded'));
    for (const m of modes) for (const sc of schemes) {
      await p.evaluate(async ({ m, sc, urls }) => { await window.__theme.mode(m === 'dark'); await window.__theme.scheme(sc, urls); }, { m, sc, urls });
      const spots = await p.evaluate(() => { const cur = document.querySelector('#adminmenu li.wp-has-current-submenu > a, #adminmenu li.current > a'), other = [...document.querySelectorAll('#adminmenu > li.wp-not-current-submenu.wp-has-submenu > a')].find((a) => { const r = a.getBoundingClientRect(); return r.height > 8 && r.top > 60 && r.bottom < 860; }); return [cur, other].filter(Boolean).map((a, i) => { a.dataset.spot = i; return i; }); });
      for (const i of spots) {
        const a = p.locator(`#adminmenu a[data-spot="${i}"]`);
        await a.scrollIntoViewIfNeeded().catch(() => {});
        const box = await a.boundingBox();
        if (!box) continue;
        await p.mouse.move(700, 500);
        await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 });
        await p.waitForTimeout(330);
        const bad = await p.evaluate((n) => {
          const li = document.querySelector(`#adminmenu a[data-spot="${n}"]`).parentElement, out = [];
          for (const x of [li.firstElementChild, ...li.querySelectorAll('.wp-submenu a')]) { const r = x.getBoundingClientRect(); if (r.height > 2 && getComputedStyle(x).visibility !== 'hidden') out.push(x); }
          return window.__theme.read(out);
        }, i);
        checks += bad.checks;
        for (const f of bad.found) merge({ checks: 0, elements: 0, found: [{ ...f, combos: [`${m}/${sc}`], worst: { ...f.worst, combo: `${m}/${sc}` } }] }, `mouse${fold ? ' folded' : ''} ${href}`, accent);
      }
    }
    await p.close();
  }
  await ctx.close();
}

await browser.close();
// White text straight on the accent the site owner picked: Flux Admin accepts it from 3:1 (flxa_on_color), large or not.
const whiteOnAccent = (r) => r.kind === 'contrast' && r.worst.fg === '#ffffff' && r.worst.bg === r.worst.combo.split('/')[0].toLowerCase();
const accentText = new Map([...all.values()].filter(whiteOnAccent).map((r) => [r.name + r.part, r.worst.value]));
// (its hover and pressed tones are darker, so they only get closer to 4.5:1)
const onAccent = (r, min) => r.kind === 'contrast' && r.worst.fg === '#ffffff' && r.worst.value >= Math.max(min, accentText.get(r.name + r.part) ?? 99);
const owned = [];
for (const [k, r] of all) {
  const hit = o.strict ? null : known.find((x) => (x.onAccent ? onAccent(r, x.onAccent) : r.where.every((w) => x.re.test(w)) && (!x.sel || x.sel.test(r.name))));
  if (hit) { hit.hits++; owned.push({ ...r, owner: hit.owner }); all.delete(k); }
}
const rows = [...all.values()].sort((a, b) => b.where.length * b.combos.length - a.where.length * a.combos.length);
const by = {};
for (const r of rows) by[r.kind] = (by[r.kind] || 0) + 1;
for (const r of rows.slice(0, +o.top)) {
  const w = r.worst;
  console.log(`${r.kind.toUpperCase()} ${r.state} ${w.value}${w.need ? '<' + w.need : ''} ${w.fg ? `${w.fg} on ${w.bg}` : w.note || ''} [${w.combo}] x${r.combos.length}\n    ${r.name} :: ${r.part} "${r.text}"\n    ${r.where.slice(0, 4).join(', ')}${r.where.length > 4 ? ` +${r.where.length - 4}` : ''}`);
}
for (const n of [...new Set(notes)]) console.log('NOTE ' + n);
for (const k of known.filter((x) => x.hits)) console.log(`KNOWN ${k.owner}: ${k.hits} (${k.reason})`);
console.log(`\n${rows.length} problems ${JSON.stringify(by)}; ${checks} measurements, ${elements} elements, ${Math.round((Date.now() - started) / 1000)} s`);
if (o.out) {
  mkdirSync(o.out, { recursive: true });
  writeFileSync(path.join(o.out, 'admin-theme.json'), JSON.stringify({ rows: rows.map((r) => ({ ...r, count: r.combos.length, combos: r.combos.slice(0, 40) })), owned: owned.map((r) => ({ ...r, count: r.combos.length, combos: r.combos.slice(0, 10) })), notes, checks, elements }, null, 1));
}
process.exit(rows.length || notes.length ? 1 : 0);
