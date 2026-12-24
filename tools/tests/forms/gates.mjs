// What a visitor gets from Flux Forms, measured in a browser on the pages pages.php makes. See README.md.
// node tools/tests/forms/gates.mjs --url http://127.0.0.1:8927 [--only overflow,ids,headings,contrast,keyboard,fields,badge] [--shots DIR]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { chromium } = process.env.KIT ? createRequire(process.env.KIT + '/node/package.json')('playwright') : await import('playwright');
const { values: o } = parseArgs({ options: { url: { type: 'string' }, only: { type: 'string' }, shots: { type: 'string' } } });
if (!o.url) { console.error('Usage: gates.mjs --url URL [--only name,name] [--shots DIR]'); process.exit(2); }
const only = o.only ? new Set(o.only.split(',')) : null, on = (n) => !only || only.has(n);
const measure = readFileSync(new URL('./measure.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, proxy: { server: 'http://127.0.0.1:9', bypass: new URL(o.url).hostname } });
const PAGES = ['one', 'steps', 'one-twice', 'twice', 'both', 'heading'];
const STEP = 10000000; // FLXF_Form_Copies::STEP
let bad = 0, checks = 0;
const report = (name, list) => {
  checks++;
  const n = [...new Set(list)];
  if (n.length) bad++;
  console.log(n.length ? `FAIL  ${name}: ${n.length}\n${n.slice(0, 12).map((l) => '        ' + l).join('\n')}` : `ok    ${name}`);
};
const open = async (slug, opt = {}) => {
  const c = await browser.newContext({ viewport: { width: opt.w || 1360, height: 900 }, colorScheme: opt.dark ? 'dark' : 'light', reducedMotion: 'reduce', bypassCSP: true });
  const p = await c.newPage();
  p.setDefaultTimeout(60000);
  p.errors = []; p.sent = []; p.files = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  // The answers never leave the browser.
  await p.route(/Emsfb(\/|%2F)v1(\/|%2F)/, async (r) => {
    const q = r.request(), u = decodeURIComponent(q.url()), json = (d) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
    if (u.includes('message/add')) { p.sent.push({ ...JSON.parse(q.postData()), header: (await q.allHeaders())['form-id'] }); return json({ success: true, data: { success: true, track: 'GATE123', m: '' } }); }
    if (u.includes('file/upload')) { p.files.push(q.postData() || ''); return json({ success: true, data: { success: true, ID: 1, id: 1, name: 'gate.pdf', type: 'application/pdf', file: { url: o.url + '/gate.pdf', file: 'gate.pdf', type: 'application/pdf' } } }); }
    return json({ nonce: 'x' });
  });
  await p.goto(`${o.url}/forms-${slug}/`, { waitUntil: 'load', timeout: 90000 });
  // The form wires its fields after a delay that grows with their number.
  await p.waitForFunction(() => typeof efb_var === 'object' && efb_var && efb_var.rest_url && document.querySelector('.body_efb'));
  await p.waitForTimeout(3000);
  await p.evaluate(measure);
  return p;
};
const run = (p, fn) => p.evaluate((f) => window.efbGate[f](), fn);
// The body of the n-th form on the page.
const nth = (p, n) => p.locator('.body_efb').nth(n);

for (const slug of PAGES) {
  if (on('overflow')) {
    const p = await open(slug, { w: 320 });
    for (const w of [320, 390, 1360]) {
      await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(250);
      report(`overflow: ${slug} at ${w}px`, await run(p, 'overflow'));
      if (o.shots) { mkdirSync(o.shots, { recursive: true }); await p.screenshot({ path: `${o.shots}/${slug}-${w}.png`, fullPage: true }); }
    }
    await p.context().close();
  }
  if (on('ids') || on('headings') || on('contrast')) {
    const p = await open(slug);
    if (on('ids')) report(`ids: ${slug}: once each`, await run(p, 'ids'));
    // Without the attribute the title stays the H4 it always was.
    if (on('headings')) {
      if (slug === 'one' || slug === 'steps') report(`headings: ${slug}: the title is an H4`, await p.evaluate(() => (document.getElementById('title_efb').tagName === 'H4' ? [] : [document.getElementById('title_efb').tagName])));
      else report(`headings: ${slug}: no level skipped`, await run(p, 'headings'));
    }
    if (on('contrast')) {
      const all = () => p.evaluate(() => document.querySelectorAll('.body_efb fieldset:not([data-step$="3-efb"])').forEach((f) => f.classList.remove('d-none')));
      await all();
      report(`contrast: ${slug}: light, every step`, await run(p, 'contrast'));
      const d = await open(slug, { dark: true });
      await d.evaluate(() => document.querySelectorAll('.body_efb fieldset').forEach((f) => f.id.startsWith('efb-final') || f.classList.remove('d-none')));
      report(`contrast: ${slug}: dark, every step`, await run(d, 'contrast'));
      await d.context().close();
    }
    report(`scripts: ${slug}: no errors`, p.errors);
    await p.context().close();
  }
}

/* The error monitor (seen by administrators) must not widen a phone page, hidden or shown. */
if (on('badge')) {
  const p = await open('both', { w: 320 });
  const out = [];
  if ((await p.locator('#efb-error-badge').count()) > 1) out.push('more than one badge');
  await p.evaluate(() => window.EFB_ERROR_PANEL && EFB_ERROR_PANEL.showBadge && EFB_ERROR_PANEL.showBadge());
  await p.waitForTimeout(300);
  out.push(...(await run(p, 'overflow')));
  report('badge: shown at 320px', out);
  await p.context().close();
}

/* Filled and sent with the keyboard only. */
if (on('keyboard')) {
  // Tab until the focus is on a match inside this form; the order of the page decides.
  const tab = async (p, body, sel, max = 120) => {
    for (let i = 0; i < max; i++) {
      if (await body.evaluate((b, s) => b.contains(document.activeElement) && document.activeElement.matches(s), sel)) return true;
      await p.keyboard.press('Tab');
    }
    return false;
  };
  const press = async (p, body, name) => {
    const b = body.locator(name);
    await b.focus();
    if (!(await b.evaluate((e) => e === document.activeElement))) return false;
    await p.keyboard.press('Enter');
    await p.waitForTimeout(1200);
    return true;
  };
  const NEXT = ':is(#next_efb,[data-efb-id="next_efb"])', SEND = ':is(#btn_send_efb,[data-efb-id="btn_send_efb"])', LAST = ':is(#efb-final-step,[data-efb-id="efb-final-step"])';
  const check = async (p, n, copy, want, out) => {
    await p.waitForTimeout(2500);
    if (p.sent.length !== 1) { out.push(`${p.sent.length} requests`); return; }
    const s = p.sent[0], real = await nth(p, 0).getAttribute('data-formid'), id = await nth(p, n).getAttribute('data-formid');
    if (copy && +id !== +real + STEP) out.push(`form number ${id}`);
    if (String(s.id) !== id || String(s.header) !== id) out.push(`sent as ${s.id} / ${s.header}, form is ${id}`);
    for (const v of want) if (!s.value.includes(v)) out.push(`“${v}” was not sent`);
    const thanks = await nth(p, n).locator(LAST).innerText();
    if (!/GATE123/.test(thanks)) out.push(`no thank-you: ${thanks.slice(0, 60)}`);
    const level = await nth(p, n).getAttribute('data-heading');
    if (level) out.push(...(await nth(p, n).locator(LAST).evaluate((e, l) => [...e.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => h.getAttribute('role') !== 'presentation' && h.getAttribute('aria-level') !== l).map((h) => `${h.tagName} of the answer is not on level ${l}`), level)));
    out.push(...(await run(p, 'ids')));
  };
  for (const [slug, n, copy] of [['one', 0, false], ['one-twice', 0, false], ['one-twice', 1, true]]) {
    const p = await open(slug), body = nth(p, n), out = [];
    if (!(await tab(p, body, 'input[type=text]'))) out.push('the name is not reached');
    await p.keyboard.type('Ada ' + n);
    if (!(await tab(p, body, 'input[type=email]'))) out.push('the e-mail is not reached');
    await p.keyboard.type('not an address');
    await press(p, body, SEND);
    if (p.sent.length) out.push('sent with a wrong e-mail');
    await body.locator('input[type=email]').fill(''); await body.locator('input[type=email]').focus(); await p.keyboard.type('ada@example.com');
    if (!(await tab(p, body, 'textarea'))) out.push('the message is not reached');
    await p.keyboard.type('Hello ' + n);
    if (!(await press(p, body, SEND))) out.push('the button takes no focus');
    await check(p, n, copy, ['Ada ' + n, 'ada@example.com', 'Hello ' + n], out);
    report(`keyboard: ${slug}, form ${n + 1}`, [...out, ...p.errors]);
    await p.context().close();
  }
  for (const [slug, n, copy] of [['steps', 0, false], ['twice', 0, false], ['twice', 1, true], ['both', 1, false]]) {
    const p = await open(slug), body = nth(p, n), out = [];
    await tab(p, body, 'input[type=text]'); await p.keyboard.type('Ada ' + n);
    await press(p, body, NEXT);
    if (await body.locator('textarea').isVisible()) out.push('the second step opened without the required answers');
    await body.locator('input[type=email]').focus(); await p.keyboard.type('ada@example.com');
    if (!(await tab(p, body, 'input[type=radio]'))) out.push('the choice is not reached');
    await p.keyboard.press('Space');
    await tab(p, body, 'input[type=checkbox]'); await p.keyboard.press('Space');
    await tab(p, body, 'select'); await p.keyboard.type('Rome');
    await press(p, body, NEXT);
    if (!(await body.locator('textarea').isVisible())) out.push('the second step did not open');
    else {
      await tab(p, body, 'textarea'); await p.keyboard.type('Hello ' + n);
      await body.locator('input[type=file]').setInputFiles({ name: 'gate.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 gate') });
      await p.waitForTimeout(2500);
      if (p.files.length !== 1) out.push(`${p.files.length} uploads`);
      if (o.shots) await p.screenshot({ path: `${o.shots}/${slug}-form${n + 1}-step2.png`, fullPage: true });
      await press(p, body, NEXT);
      await check(p, n, copy, ['Ada ' + n, 'ada@example.com', 'First', 'Trees', 'Rome', 'Hello ' + n, 'gate.pdf'], out);
      if (o.shots) await p.screenshot({ path: `${o.shots}/${slug}-form${n + 1}-sent.png`, fullPage: true });
      const other = await p.locator('.body_efb').evaluateAll((all, i) => all.filter((b, k) => k !== i && [...b.querySelectorAll('input[type=text],textarea')].some((e) => e.value)).length, n);
      if (other) out.push('the other form changed');
    }
    report(`keyboard: ${slug}, form ${n + 1}, with a file`, [...out, ...p.errors]);
    await p.context().close();
  }
}

/* Phone and file: what is sent is what the visitor last wrote, and nothing wrong is dropped without a word. */
if (on('fields')) {
  for (const [slug, n] of [['one', 0], ['one-twice', 1], ['both', 0]]) {
    const p = await open(slug, { w: 390 }), body = nth(p, n), out = [];
    const phone = body.locator('.intlPhone:not(.d-none)'), file = body.locator('input[type=file]'), name = body.locator('input[type=text]').first();
    const send = async () => { await body.locator(':is(#btn_send_efb,[data-efb-id="btn_send_efb"])').click(); await p.waitForTimeout(1500); };
    const write = async (v) => { await phone.fill(v); await name.focus(); await p.waitForTimeout(200); };
    const lists = await body.locator('.iti__selected-country').count();
    if (lists !== 1) out.push(`${lists} country lists on one phone field`);
    await body.locator('.iti__selected-country').first().click();
    await p.waitForTimeout(300);
    out.push(...(await p.evaluate(() => {
      const box = [...document.querySelectorAll('.iti__dropdown-content')].find((e) => !e.classList.contains('iti__hide')), r = box.getBoundingClientRect(), bad = [];
      if (r.left < 0 || r.right > innerWidth) bad.push(`the country list is ${Math.round(r.left)} to ${Math.round(r.right)} px on a ${innerWidth} px screen`);
      const want = new Intl.DisplayNames([document.documentElement.lang], { type: 'region' }).of('DE'), got = box.querySelector('[data-country-code=de] .iti__country-name').textContent;
      if (want !== got) bad.push(`Germany is called ${got}, not ${want}`);
      return bad;
    })));
    await p.keyboard.press('Escape');
    await name.fill('Ada'); await body.locator('input[type=email]').fill('ada@example.com');
    await write('+49 1');
    await send();
    if (p.sent.length) out.push('sent without the wrong number');
    await write('+90 532 123 45 67'); await write('+49 1512 3456789');
    await file.setInputFiles({ name: 'gate.png', mimeType: 'image/png', buffer: Buffer.from('x') });
    await p.waitForTimeout(500);
    const said = await body.locator('[id^="glist0001"][id$="_-message"]').innerText();
    if (!/PDF.*DOCX/.test(said)) out.push(`a wrong file says “${said}”`);
    await send();
    if (p.sent.length) out.push('sent without the wrong file');
    await file.setInputFiles({ name: 'GATE.PDF', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 gate') });
    await p.waitForTimeout(2500);
    if (p.files.length !== 1) out.push(`${p.files.length} uploads`);
    await send(); await p.waitForTimeout(1500);
    if (p.sent.length !== 1) out.push(`${p.sent.length} requests`);
    else if (!p.sent[0].value.includes('+4915123456789') || p.sent[0].value.includes('+905321234567')) out.push('the first number was sent, not the last');
    report(`fields: ${slug}, form ${n + 1}`, [...out, ...p.errors]);
    await p.context().close();
  }
}

await browser.close();
console.log(bad ? `\n${bad} of ${checks} checks failed` : `\n${checks} checks passed`);
process.exit(bad ? 1 : 0);
