// Test against a local site from tools/tests/wp-graphql/site.sh with Flux Admin (app rail on), CRM, SEO,
// Analytics, Speed and Tasks enabled and the standard administrator menu. define( 'FLX_PUBLIC_ASSETS', false )
// keeps the file names sharedAssets() reads. Activate Chat and Users to also exercise their screens.
// node tools/tests/wp-graphql/flx-graphql/navigation.mjs http://127.0.0.1:8890
// WP_ADMIN_USER and WP_ADMIN_PASSWORD override the fixture account. PW_CHROMIUM selects Chromium.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

const site = new URL(process.argv[2] ?? 'http://127.0.0.1:8890');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use the local WordPress test site');
const executablePath = process.env.PW_CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch({ executablePath });
const exceptions = [];

const menu = (page, slug) => page.locator(`#adminmenu a[href="admin.php?page=${slug}"]`).first();
const operations = (req) => (req.headers()['x-flux-graphql-operation'] || '').split(',');
const contacts = (req) => operations(req).includes('FlxCrmContacts');

async function openSeo(page) {
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.goto(`${site.origin}/wp-admin/admin.php?page=flxseo`, { waitUntil: 'domcontentloaded' });
  await page.locator('.flxseo-app').first().waitFor();
  await page.evaluate(() => {
    window.testMenu = document.querySelector('#adminmenu');
    window.testBar = document.querySelector('#wpadminbar');
    window.testScreen = window.FlxScreensConfig.current;
    document.addEventListener('flx-screens:navigate', (event) => { window.testScreen = event.detail.page; });
  });
}

async function nonceRecovery(page) {
  await openSeo(page);
  const renewals = [];
  page.on('request', (req) => {
    if (new URL(req.url()).searchParams.get('action') === 'rest-nonce') renewals.push(req);
  });
  const results = await page.evaluate(async () => {
    const screens = window.FlxScreens;
    screens.setNonce('expired000');
    const query = () => screens.fetch(window.FlxScreensConfig.graphql, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': screens.nonce },
      body: JSON.stringify({ query: 'query ScreenNonce { __typename }' }),
    }).then(res => res.status);
    return Promise.all([query(), query()]);
  });
  assert.deepEqual(results, [200, 200]);
  assert.equal(renewals.length, 1, 'Concurrent failures should share a single nonce refresh');
  assert(await page.evaluate(() => window.testMenu?.isConnected && window.FlxScreens.nonce !== 'expired000'));
}

async function expectScreen(page, slug) {
  await page.waitForFunction((slug) => window.testScreen === slug, slug);
  await page.locator('.flx-screen:not(.is-incoming)').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('page'), slug);
  assert(await page.evaluate(() => window.testMenu?.isConnected && window.testBar?.isConnected), 'WordPress chrome was replaced');
}

// Hold the real data request until the test has checked what the user sees while it is pending.
async function withPendingContacts(page, check) {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const pattern = /[/?]graphql\b/;
  const hold = async (route) => {
    if (contacts(route.request())) await gate;
    await route.continue();
  };
  await page.route(pattern, hold);
  try {
    await Promise.all([
      page.waitForRequest(contacts),
      menu(page, 'flx-crm-contacts').evaluate((link) => link.click()),
    ]);
    await check();
  } finally {
    release();
    await page.unrouteAll({ behavior: 'wait' });
  }
  await page.waitForLoadState('networkidle');
}

async function expectDesktopSidebar(page) {
  const result = await page.evaluate(() => {
    const { wrap, parent, menu, pins, fades } = window.testSidebar;
    const currentPins = menu.querySelectorAll(':scope > li.flxa-pin');
    // Only the fixture's bundled logos are guaranteed small enough to inline. Other plugins can supply URLs.
    const logos = Array.from(menu.querySelectorAll(':scope > li.flxa-logo'))
      .filter((item) => ['flxseo', 'flx-speed', 'flx-analytics'].includes(window.FLXA.menu.ids[item.id]));
    const badLogos = logos.filter((item) => {
      const icon = item.querySelector('.wp-menu-image');
      if (!icon) return true;
      const style = getComputedStyle(icon);
      return !style.backgroundImage.includes('data:image/svg+xml,') || style.opacity !== '1';
    });
    return {
      stable: parent === document.getElementById('adminmenumain') && wrap === document.querySelector('#adminmenumain > #adminmenuwrap')
        && menu === document.querySelector('#adminmenuwrap > #adminmenu'),
      samePins: pins.length === currentPins.length && pins.every((pin, i) => pin === currentPins[i]),
      logos: logos.length, badLogos: badLogos.map((item) => item.id),
      transition: getComputedStyle(wrap).viewTransitionName, fades,
    };
  });
  assert(result.stable, 'The desktop sidebar must keep the original WordPress nodes and parent');
  assert(result.samePins, 'Changing the active plugin must not reorder pinned menu nodes');
  assert(result.logos > 0, 'Expected bundled Flux Admin menu logos');
  assert.deepEqual(result.badLogos, [], 'Bundled menu logos must be inline and fully opaque');
  assert.equal(result.transition, 'none', 'The sidebar must not participate in a named view transition');
  assert.deepEqual(result.fades, [], 'The desktop menu and its logos must not fade during navigation');
}

async function desktop(page) {
  // Snapshot the server markup before deferred modules load. The sidebar chunk can beat openSeo().
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState !== 'interactive' || window !== window.top) return;
      const wrap = document.getElementById('adminmenuwrap');
      if (!wrap) return;
      const menu = wrap.querySelector('#adminmenu');
      const pins = Array.from(menu.querySelectorAll(':scope > li.flxa-pin'));
      const fades = [];
      window.testSidebar = { wrap, parent: wrap.parentElement, menu, pins, fades };
      wrap.addEventListener('transitionrun', ({ target, propertyName }) => {
        if (propertyName === 'opacity' && target.matches('#adminmenuwrap, #adminmenu, .flxa-logo .wp-menu-image')) fades.push(target.id || target.className);
      });
    });
  });
  await openSeo(page);
  await page.locator('#adminmenuwrap[data-sidebar="sidebar"][data-state]').waitFor({ state: 'attached' });
  await expectDesktopSidebar(page);
  await withPendingContacts(page, async () => {
    await page.goBack();
    await page.waitForURL('**/admin.php?page=flxseo');
  });
  await expectScreen(page, 'flxseo');
  assert.equal(await page.locator('.flx-screen.is-incoming, .flx-screens-bar.is-on').count(), 0);
  await page.goForward();
  await expectScreen(page, 'flx-crm-contacts');
  await page.locator('.flxcrm-chips').waitFor();
  await expectDesktopSidebar(page);
  await page.goBack();
  await expectScreen(page, 'flxseo');

  // After 31 seconds the cached list should paint while a single refresh is blocked.
  await page.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 31_000;
  });
  const reads = [];
  page.on('request', (request) => { if (contacts(request)) reads.push(request.method()); });
  await withPendingContacts(page, async () => {
    await expectScreen(page, 'flx-crm-contacts');
    await page.locator('.flxcrm-chips').waitFor();
  });
  assert.equal(reads.length, 1, `Contacts read ${reads.join(' + ')}`);

  await page.keyboard.press('Control+k');
  const search = page.locator('.flxa-pal input');
  await search.fill('SEO');
  await search.press('Enter');
  await expectScreen(page, 'flxseo');
  assert(await search.isHidden());
  await expectDesktopSidebar(page);

  const before = await page.evaluate(() => location.href);
  assert(await page.evaluate(() => [
    'admin.php?page=flx-no-such-screen', 'admin.php?page=flx-crm-contacts&id=1',
    'admin.php?page=flx-crm&action=edit', 'admin.php?page=flx-crm&_wpnonce=test', 'index.php',
  ].every((href) => !window.FlxScreens.go(href))));
  assert.equal(await page.evaluate(() => {
    window.addEventListener('flx-screens:before', (event) => event.preventDefault(), { once: true });
    return window.FlxScreens.go('admin.php?page=flx-crm-contacts');
  }), false, 'A screen with unsaved edits can veto the in-place transition');
  assert.equal(page.url(), before);

  // popstate runs after the address has changed. Cancel must bring us back to the editor entry,
  // even when a screen has used replaceState to store its filters without keeping history.state.
  await page.evaluate(() => {
    history.replaceState(null, '', location.href + '#editor');
    window.addEventListener('flx-screens:before', (event) => event.preventDefault(), { once: true });
    window.pops = 0;
    window.addEventListener('popstate', () => { window.pops++; });
  });
  const dialog = page.waitForEvent('dialog').then(async (d) => {
    const type = d.type();
    await d.dismiss();
    return type;
  });
  await page.evaluate(() => history.back());
  assert.equal(await dialog, 'confirm');
  await page.waitForFunction(() => window.pops >= 2);
  assert.equal(page.url(), before + '#editor');
  await expectScreen(page, 'flxseo');
  await page.goBack();
  await expectScreen(page, 'flx-crm-contacts');
  await page.goForward();
  await expectScreen(page, 'flxseo');
}

async function sharedAssets(page) {
  const urls = [];
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname;
    if (path.includes('/assets/flux/')) urls.push(path);
  });
  await openSeo(page);
  const reads = [];
  page.on('request', (request) => { if (contacts(request)) reads.push(request.method()); });
  await Promise.all([
    page.waitForRequest(contacts),
    menu(page, 'flx-crm-contacts').dispatchEvent('pointerover'),
  ]);
  for (const slug of ['flx-crm-contacts', 'flx-analytics', 'flx-speed', 'flxseo']) {
    await menu(page, slug).evaluate((link) => link.click());
    await expectScreen(page, slug);
  }
  assert.equal(reads.length, 1, 'A menu click must reuse the hover request');
  for (const file of ['flux-modules.js', 'flux-modules.css']) {
    assert.equal(urls.filter((url) => url.endsWith('/' + file)).length, 1, `Only one ${file} should load`);
  }
  assert.deepEqual(urls.filter((url) => !url.includes('/flx-admin/assets/flux/')), []);
}

async function sidebarResize(page) {
  await openSeo(page);
  const grip = page.locator('.flxa-resizer');
  const fold = page.locator('[data-flxa-fold]').first();
  const dragTo = async x => {
    const box = await grip.boundingBox();
    assert(box && box.width >= 10, 'Sidebar must have a usable resize handle');
    await page.mouse.move(box.x + box.width / 2, 450);
    await page.mouse.down();
    await page.mouse.move(x, 450, { steps: 8 });
  };
  const width = px => page.waitForFunction(
    value => parseFloat(getComputedStyle(document.querySelector('#adminmenuwrap')).width) === value, px,
  );
  await dragTo(330);
  await page.mouse.up();
  await width(330);
  const offsets = await page.evaluate(() => {
    const deltas = [];
    let heading;
    for (const item of document.querySelectorAll('#adminmenu > li')) {
      if (item.matches('.flxa-gh')) heading = item.querySelector('.separator');
      if (!heading?.offsetWidth || !item.matches('.menu-top:not(.flxa-pin,.flxa-solo)')) continue;
      const icon = item.querySelector('a.menu-top .wp-menu-image');
      if (icon?.offsetWidth) deltas.push(icon.getBoundingClientRect().left - heading.getBoundingClientRect().left);
    }
    return deltas;
  });
  assert(offsets.length && offsets.every(delta => Math.abs(delta) < 1), 'Expanded icons align with their group headings');
  await dragTo(190);
  await width(200);
  await page.mouse.move(168, 450);
  await page.waitForSelector('body.folded');
  await page.mouse.up();
  await page.waitForFunction(() => {
    const active = document.querySelector('#adminmenu > li.menu-top:is(.current,.wp-has-current-submenu)');
    if (!active) return false;
    const card = active.getBoundingClientRect();
    const icon = active.querySelector('.wp-menu-image').getBoundingClientRect();
    return Math.abs(card.left + card.width / 2 - icon.left - icon.width / 2) < 1;
  }, null, { timeout: 3000 });
  await fold.click();
  await width(330);
  await grip.press('ArrowLeft');
  await width(320);
  await grip.dblclick();
  assert.equal(await page.evaluate(() => localStorage.getItem('flxa-side-w')), null);
}

async function crmTabs(page) {
  page.on('pageerror', (error) => exceptions.push(error.message));
  const url = site.origin + '/wp-admin/admin.php?page=flx-crm';
  const tab = (id) => page.locator(`.flxcrm-app [role="tab"][id$="-trigger-${id}"]`);
  const open = async (suffix) => {
    await page.goto(url + suffix, { waitUntil: 'domcontentloaded' });
    await tab('contacts').waitFor();
    await page.evaluate(() => { window.crmTabs = document.querySelector('.flxcrm-app [role="tablist"]'); });
  };
  const check = async (id, hash = '') => {
    const slug = 'flx-crm-' + id;
    await page.waitForURL((u) => u.search === '?page=' + slug && u.hash === hash);
    assert(await page.evaluate((slug) => document.title === window.FlxScreensConfig.routes[slug].title, slug));
    assert.equal(await tab(id).getAttribute('aria-selected'), 'true');
    assert.equal(await menu(page, slug).getAttribute('aria-current'), 'page');
    assert(await page.evaluate(() => window.crmTabs?.isConnected), 'CRM must keep its mounted tab list');
  };

  // A PHP deep link must be usable with Back even on an empty fixture.
  await open('-contacts&action=new');
  await check('contacts', '#/contacts/new');
  await tab('contacts').click();
  await check('contacts');
  await page.goBack();
  await check('contacts', '#/contacts/new');
  await page.goForward();
  await check('contacts');
  const strip = page.locator('.flxcrm-app .flx-sections__bar');
  const top = () => strip.evaluate(el => Math.round(el.getBoundingClientRect().top + window.scrollY));
  const contactsTop = await top();
  await tab('segments').click();
  await check('segments');
  assert.equal(await top(), contactsTop, 'Section descriptions must not move the tab strip');
  assert(await tab('segments').evaluate((node) => node === document.activeElement), 'Tab focus was stolen');
  await menu(page, 'flx-crm-contacts').click();
  await check('contacts');
  await page.goBack();
  await check('segments');
  await page.goForward();
  await check('contacts');

  // Older bookmarks carry a different parent slug. Filters belong to the child hash.
  await open('#/segments');
  await check('segments');
  await page.evaluate(() => { location.hash = '#/contacts?role=donor'; });
  await check('contacts', '#/contacts?role=donor');
  await page.goBack();
  await check('segments');
}

async function crmTable(page) {
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.goto(`${site.origin}/wp-admin/admin.php?page=flx-crm-contacts`, { waitUntil: 'domcontentloaded' });
  const tools = page.locator('.flxcrm-app .flx-data__tools');
  const toggle = tools.locator('.flx-filters__toggle');
  const panel = tools.locator('.flx-filters__panel');
  const view = tools.locator('.flx-data__view');
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  const position = el => el.evaluate(node => {
    const { x, y } = node.getBoundingClientRect();
    return [Math.round(x), Math.round(y + scrollY)];
  });
  const initial = await position(view);
  assert.equal((await position(toggle))[1], initial[1]);
  assert.equal(await view.locator('.flx-data__tool-label').isVisible(), false);
  const search = tools.locator('input[type=search]');
  assert(await search.evaluate(el => parseFloat(getComputedStyle(el).paddingInlineStart) >= 34));
  // Check the very first style change. Waiting for the transition to finish
  // would miss a dark outline flashing from currentColor to transparent.
  const focus = await search.evaluate(async field => {
    const initial = getComputedStyle(field).outlineColor;
    field.focus();
    const first = getComputedStyle(field).outlineColor;
    // WordPress animates the shadow itself, so check its size after it settles.
    await Promise.all(field.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
    const style = getComputedStyle(field);
    return { initial, first, settled: style.outlineColor, shadow: style.boxShadow };
  });
  assert.equal(focus.initial, 'rgba(0, 0, 0, 0)');
  assert.equal(focus.first, focus.initial);
  assert.equal(focus.settled, focus.initial);
  assert(/0px 0px 0px [1-3]px/.test(focus.shadow), `WP must preserve the field's focus ring: ${focus.shadow}`);
  await toggle.tap();
  await panel.waitFor();
  assert.deepEqual(await position(view), initial);
  assert.equal(await panel.getByRole('combobox').count(), 4);
  // Exercise scroll locking at the bottom of a long wp-admin page even on an empty test site.
  await panel.evaluate(el => { el.style.marginBlockStart = '120vh'; });
  const trigger = panel.getByRole('combobox').first();
  await trigger.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await page.evaluate(() => window.scrollY);
  assert(before > 0);
  await trigger.tap();
  await page.getByRole('listbox').waitFor();
  assert.equal(await page.evaluate(() => window.scrollY), before, 'Opening a ReUI menu reset the page scroll');
  await page.keyboard.press('Escape');
  await page.getByRole('listbox').waitFor({ state: 'hidden' });
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
}

// Apps cover the page beside the folded menu. They open in place, one after another, and leave nothing behind.
async function appRail(page) {
  await openSeo(page);
  assert(await page.evaluate(() => !!window.FLXA.appRail), 'Enable the app rail in the local test fixture');
  const folded = () => page.evaluate(() => document.body.classList.contains('folded'));
  const original = await folded();
  const app = async (slug, selector) => {
    await expectScreen(page, slug);
    await page.locator(selector).first().waitFor();
    const box = await page.locator('.flx-screen').boundingBox();
    const view = page.viewportSize();
    assert(box && Math.abs(box.x + box.width - view.width) < 1 && Math.abs(box.y + box.height - view.height) < 1, `${slug} must fill the page`);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).paddingTop), '0px');
    assert(await folded());
    assert.equal(await page.locator('.flx-screen').count(), 1);
  };
  await menu(page, 'flx-tasks').click();
  await app('flx-tasks', 'html.flx-screen-full body.flxa-appmode.flxg-page .flx-screen');
  if (await page.evaluate(() => !!window.FlxScreensConfig.routes['flx-chat'])) {
    await menu(page, 'flx-chat').evaluate((link) => link.click());
    await expectScreen(page, 'flx-chat');
    await page.locator('body.flxa-appmode.flxc-page:not(.flxg-page) #flxc-app').waitFor();
    assert.equal(await page.locator('#flxa-bottom a[aria-current="page"][href*="flx-chat"]').count(), 1);
    await page.goBack();
    await app('flx-tasks', 'html.flx-screen-full body.flxa-appmode.flxg-page:not(.flxc-page) .flx-screen');
  }
  await page.goBack();
  await expectScreen(page, 'flxseo');
  assert.equal(await page.locator('html.flx-screen-full, body.flxa-appmode, body.flxg-page, body.flxc-page').count(), 0);
  assert.equal(await folded(), original);
  assert.equal(await page.locator('.wrap.flx-screen-wrap > .flx-screen').count(), 1);
  await page.goForward();
  await app('flx-tasks', 'html.flx-screen-full body.flxa-appmode.flxg-page .flx-screen');
}

// The media library belongs to one page's load. The navigator takes it from that page when the screen asks for it.
async function pageParts(page) {
  const asked = [];
  page.on('request', (r) => { if (r.headers()['x-flux-screen-parts']) asked.push(new URL(r.url()).searchParams.get('page')); });
  await openSeo(page);
  assert.equal(await page.evaluate(() => !!window.wp?.media), false, 'SEO does not load the media library');
  await page.evaluate(() => { window.testCore = window.wp?.i18n; });
  assert(await page.evaluate(() => window.FlxScreens.go('admin.php?page=flx-crm-events')));
  await expectScreen(page, 'flx-crm-events');
  assert.deepEqual(await page.evaluate(async () => [
    window.FlxScreens.can('wp.media'), window.FlxScreens.can('noSuchThing'),
    await window.FlxScreens.need('noSuchThing'), await window.FlxScreens.need('wp.media'), typeof window.wp.media,
  ]), [true, false, false, true, 'function']);
  await page.evaluate(() => window.wp.media({ title: 'Navigation test' }).open());
  await page.locator('.media-modal').first().waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => {
    const src = [...document.scripts].map((s) => s.src.split('?')[0]).filter(Boolean);
    return src.length - new Set(src).size;
  }), 0, 'A script must not run twice');
  await page.goBack();
  await expectScreen(page, 'flxseo');
  await page.goForward();
  await expectScreen(page, 'flx-crm-events');
  assert.deepEqual(asked, ['flx-crm-events'], 'The parts of a page are read once');
}

// WordPress's own pages run the navigator too: a Flux screen takes their place, Back shows them as they were.
async function fromWordPress(page) {
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.goto(`${site.origin}/wp-admin/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.FlxScreensConfig?.host && history.state?.flxScreen);
  await page.evaluate(() => {
    window.testMenu = document.querySelector('#adminmenu');
    window.testBar = document.querySelector('#wpadminbar');
    window.testHost = document.querySelector('#dashboard-widgets');
    window.testTitle = document.title;
    window.testScreen = '';
    document.addEventListener('flx-screens:navigate', (event) => { window.testScreen = event.detail.page; });
  });
  const dashboard = async () => {
    await page.waitForFunction(() => window.testHost.isConnected && !document.querySelector('.flx-screen'));
    assert(await page.locator('#dashboard-widgets').isVisible());
    assert.equal(await page.locator('html.flx-screen-full, body.flx-screen-page, body.flxa-appmode, body.flxg-page').count(), 0);
    assert(await page.evaluate(() => window.testMenu.isConnected && document.title === window.testTitle && document.body.classList.contains('index-php')));
    assert.equal(await page.locator('#adminmenu a[aria-current="page"]').first().getAttribute('href'), 'index.php');
  };
  await menu(page, 'flxseo').evaluate((link) => link.click());
  await expectScreen(page, 'flxseo');
  assert.equal(await page.evaluate(() => window.testHost.isConnected || document.body.classList.contains('index-php')), false);
  await page.goBack();
  await dashboard();
  await page.goForward();
  await expectScreen(page, 'flxseo');
  await page.locator('#adminmenu a[href="index.php"]').first().evaluate((link) => link.click());
  await dashboard();
  await menu(page, 'flx-tasks').evaluate((link) => link.click());
  await expectScreen(page, 'flx-tasks');
  await page.goBack();
  await dashboard();

  // Something typed is not thrown away in silence: the page is left with a page load.
  await page.goto(`${site.origin}/wp-admin/options-general.php`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.FlxScreensConfig?.host && history.state?.flxScreen);
  await page.locator('#blogdescription').pressSequentially('x');
  assert.equal(await page.evaluate(() => window.FlxScreens.go('admin.php?page=flxseo')), false);
  // Editors are not left in place.
  await page.goto(`${site.origin}/wp-admin/upload.php`, { waitUntil: 'load' });
  assert.equal(await page.evaluate(() => typeof window.FlxScreensConfig), 'undefined');
}

// While the first data of a screen is on its way the old screen stays; no spinner, no skeleton.
async function noPlaceholders(page) {
  await openSeo(page);
  await page.evaluate(() => {
    window.testPlaceholders = 0;
    const look = () => {
      const shown = [...document.querySelectorAll('.flx-screen:not(.is-incoming) :is(.loading, [data-slot="skeleton"])')];
      if (shown.some((el) => el.getClientRects().length)) window.testPlaceholders++;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await withPendingContacts(page, async () => {
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.testScreen), 'flxseo', 'The old screen stays while the data is pending');
    assert(await page.locator('.flxseo-app').first().isVisible());
    assert.equal(await menu(page, 'flx-crm-contacts').getAttribute('aria-current'), 'page', 'The menu answers the click at once');
  });
  await expectScreen(page, 'flx-crm-contacts');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.testPlaceholders), 0);
}

// From page to page with a page load: one step, with the menu where it was (Flux Admin).
async function pageChange(page) {
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.addInitScript(() => {
    window.addEventListener('pagereveal', (event) => {
      window.testChange = !!event.viewTransition;
      window.testComplete = !!document.getElementById('flxa-page-end');
      event.viewTransition?.finished.then(() => {
        const screen = document.querySelector('.flx-screen');
        window.testShown = !screen || !!screen.querySelector(':scope > :not(noscript)');
      });
    });
  });
  await page.goto(`${site.origin}/wp-admin/upload.php`, { waitUntil: 'load' });
  assert.equal(await page.locator('#flxa-page-end, link[href$="#flxa-page-end"]').count(), 0, 'A first visit paints as soon as it can');
  assert.equal(await page.locator('#wp-view-transitions-admin-inline-css').count(), 0);
  await Promise.all([page.waitForEvent('load'), menu(page, 'flxseo').evaluate((link) => link.click())]);
  await page.waitForFunction(() => window.testShown !== undefined);
  assert.deepEqual(await page.evaluate(() => [window.testChange, window.testComplete, window.testShown]), [true, true, true]);
  assert.equal(await page.locator('html.flxa-hold').count(), 0);

  // A group of the menu that a page has opened stays open on the next page.
  const open = () => page.evaluate(() => [...document.querySelectorAll('#adminmenu li.flxa-gh:not(.is-closed)')].map((sep) => sep.getAttribute('aria-label')));
  const before = await open();
  await page.goto(`${site.origin}/wp-admin/upload.php`, { waitUntil: 'load' });
  const after = await open();
  assert.deepEqual(before.filter((name) => !after.includes(name)), []);

  // What the browser may prepare: no actions, no Flux screens, and only pages of WordPress run ahead of a click.
  const ahead = (href, own = false) => page.evaluate(([to, mine]) => {
    const hits = (where, a) => {
      if (where.and) return where.and.every((w) => hits(w, a));
      if (where.or) return where.or.some((w) => hits(w, a));
      if (where.not) return !hits(where.not, a);
      if (where.selector_matches) return a.matches(where.selector_matches);
      return new URLPattern(where.href_matches, document.baseURI).test(a.href);
    };
    const a = document.createElement('a');
    a.href = to;
    if (mine) a.setAttribute('data-flx-screen', '');
    document.querySelector('#adminmenu').append(a);
    const found = [...document.querySelectorAll('script[type="speculationrules"]')].map((s) => JSON.parse(s.textContent))
      .flatMap((set) => Object.entries(set).flatMap(([kind, list]) => list.filter((r) => hits(r.where, a)).map((r) => `${kind} ${r.eagerness}`)));
    a.remove();
    return found.sort();
  }, [href, own]);
  assert.deepEqual(await ahead('edit.php?post_type=page'), ['prerender conservative', 'prerender moderate']);
  assert.deepEqual(await ahead('admin.php?page=another-plugin'), ['prefetch moderate', 'prerender conservative']);
  assert.deepEqual(await ahead('post-new.php'), ['prerender conservative']);
  assert.deepEqual(await ahead('admin.php?page=flxseo', true), []);
  for (const action of ['plugins.php?action=deactivate&plugin=x&_wpnonce=1', 'admin-post.php?action=x', 'edit.php?bulk_action=trash', '../wp-login.php?action=logout&_wpnonce=1']) {
    assert.deepEqual(await ahead(action), [], action);
  }
}

async function mobile(page) {
  await openSeo(page);
  for (const slug of ['flx-analytics', 'flxseo', 'flx-tasks']) {
    await page.locator('[data-flxa-drawer]').first().tap();
    await menu(page, slug).tap();
    await expectScreen(page, slug);
    assert(await page.evaluate(() => !document.documentElement.classList.contains('flxa-drawer-on')));
    if (slug === 'flx-analytics') {
      // The graph can be below the fold on a phone. Scrolling to its reserved space must draw it.
      // The placeholder is replaced as soon as the graph loads, so scroll it in the same DOM task.
      await page.locator('.flx-screen .flx-chart').first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForFunction(() => Array.from(document.querySelectorAll('.flx-screen canvas'))
        .some((canvas) => canvas.width > 0 && canvas.height > 0));
    }
  }
}

try {
  const login = await browser.newPage();
  await login.goto(`${site.origin}/wp-login.php`);
  await login.fill('#user_login', process.env.WP_ADMIN_USER ?? 'admin');
  await login.fill('#user_pass', process.env.WP_ADMIN_PASSWORD ?? 'admin');
  await Promise.all([
    login.waitForURL('**/wp-admin/**', { waitUntil: 'domcontentloaded' }),
    login.press('#user_pass', 'Enter'),
  ]);
  const storageState = await login.context().storageState();
  await login.close();
  for (const check of [nonceRecovery, desktop, fromWordPress, noPlaceholders, pageChange, sharedAssets, crmTabs, crmTable, mobile, appRail, pageParts, sidebarResize]) {
    const touch = check === mobile || check === crmTable;
    const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const page = await browser.newPage({ storageState, viewport, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    page.setDefaultTimeout(12_000);
    await check(page);
    await page.close();
    console.log(check.name, 'passed');
  }
  assert.deepEqual(exceptions, []);
} finally {
  await browser.close();
}
