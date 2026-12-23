/*
 * Flux screens navigator (includes/screens.php).
 *
 * A click on a link to another registered Flux screen does not reload wp-admin: the screen's package
 * bundle is imported (once per page), its first queries are fetched in one batch (already on hover), the
 * screen is mounted out of sight and swapped in when it has painted. The address, title, body classes and
 * menu highlight follow; back / forward work. What only the target's own page loads (media library, block
 * editor…) is taken from that page (includes/screen-parts.php). Everything else loads as a normal page.
 *
 * The old screen stays until the new one shows its content: on a slow server a click must not lead to a spinner. The
 * screens a user opens most, and the neighbours of the open one, are fetched ahead while the page is idle; results are
 * kept in sessionStorage between page loads. WordPress's own dashboard, lists and settings can be left in place too
 * (cfg.host, flx_admin_screen_host()).
 *
 * Results go to the page-wide store (globalThis.__flxGqlStore, packages/graphql/src/store.ts), shared with
 * every bundle on the page. Key: "<persisted id>:<variables JSON, keys sorted>".
 */
(function (w, d) {
	'use strict';
	var cfg = w.FlxScreensConfig;
	if (!cfg || !cfg.routes || !w.history || !w.history.pushState || !w.fetch || !w.URL || !w.Map) {
		return;
	}
	var routes = cfg.routes;
	var adminPath = new URL(cfg.admin, location.href).pathname;
	var scriptNonce = (d.currentScript && d.currentScript.nonce) || ''; // Sites with a Content-Security-Policy.
	function noop() {}
	function has(o, k) {
		return Object.prototype.hasOwnProperty.call(o, k);
	}
	Object.keys(routes).forEach(function (page) {
		routes[page].bundle = cfg.bundles[routes[page].bundle];
	});

	/* ---------- page-wide store (same contract as store.ts) ---------- */
	function store() {
		var s = w.__flxGqlStore;
		if (!s) {
			s = new Map();
			w.__flxGqlStore = s;
			var el = d.getElementById('flx-gql-preload');
			if (el) {
				try {
					var seed = JSON.parse(el.textContent || '{}');
					var at = typeof seed.at === 'number' ? seed.at : Date.now();
					Object.keys(seed.entries || {}).forEach(function (k) {
						s.set(k, { data: seed.entries[k], at: at });
					});
				} catch (e) { /* the preload is only a head start */ }
				el.parentNode.removeChild(el);
			}
		}
		return s;
	}
	store();

	/* ---------- results kept between page loads ---------- */
	/* A page of WordPress or of another plugin is a new document: what was read before it is still good to show at once,
	   and is refreshed then like any result of the store. This tab only, for the same user and language; what a write
	   made stale (at: 0) is not kept, and signing out clears it (also printed on the sign-in page). */
	var KEEP = 'flx-screens-data';
	var KEEP_MS = 20 * 60 * 1000;
	var KEEP_CHARS = 2000000;
	var KEEP_ENTRY = 250000;
	var keepFor = [cfg.user, cfg.opts.locale, cfg.admin].join('|');
	function forget() {
		try {
			w.sessionStorage.removeItem(KEEP);
		} catch (e) { /* no storage */ }
	}
	(function () {
		try {
			var kept = JSON.parse(w.sessionStorage.getItem(KEEP) || 'null');
			if (!kept) {
				return;
			}
			if (kept.of !== keepFor) {
				forget();
				return;
			}
			var s = store();
			kept.list.forEach(function (e) {
				if (Date.now() - e[1] < KEEP_MS && !s.has(e[0])) {
					s.set(e[0], { data: e[2], at: e[1] });
				}
			});
		} catch (e) {
			forget();
		}
	})();
	var leaving = false; // Signing out.
	function keep() {
		if (leaving) {
			return;
		}
		var list = [];
		var left = KEEP_CHARS;
		var all = [];
		store().forEach(function (e, k) {
			if (e.at > 0 && Date.now() - e.at < KEEP_MS) {
				all.push([k, e.at, e.data]);
			}
		});
		all.sort(function (a, b) { return b[1] - a[1]; }).forEach(function (e) {
			var text = left > 0 ? JSON.stringify(e) : '';
			if (text && text.length < KEEP_ENTRY && text.length < left) {
				left -= text.length;
				list.push(text);
			}
		});
		try {
			w.sessionStorage.setItem(KEEP, '{"of":' + JSON.stringify(keepFor) + ',"list":[' + list.join(',') + ']}');
		} catch (e) {
			forget();
		}
	}
	w.addEventListener('pagehide', keep);

	/* ---------- routes ---------- */
	/** The route of a page slug, also when the menu writes it with capitals (Emsfb_create). */
	function routeKey(slug) {
		if (!slug || has(routes, slug)) {
			return slug || '';
		}
		slug = slug.toLowerCase();
		return has(routes, slug) ? slug : '';
	}
	function adminFile(u) {
		return u.origin === location.origin && u.pathname.indexOf(adminPath) === 0 ? u.pathname.slice(adminPath.length) || 'index.php' : '';
	}
	/** Arguments of an address besides the page and its start page, as text. */
	function otherArgs(u, r) {
		var out = [];
		u.searchParams.forEach(function (v, k) {
			if (k !== 'page' && k !== r.startParam) {
				out.push(k + '=' + v);
			}
		});
		return out.sort().join('&');
	}
	/** A menu editor can show a page under another parent than its own: the address the menu uses opens the same page. */
	var menuLinks = null;
	function inMenu(file, page, args) {
		if (!menuLinks) {
			menuLinks = new Set();
			d.querySelectorAll('#adminmenu a[href*="page="]').forEach(function (a) {
				var u;
				try {
					u = new URL(a.href);
				} catch (e) {
					return;
				}
				var key = routeKey(u.searchParams.get('page'));
				var rest = key ? otherArgs(u, routes[key]) : '';
				if (key && adminFile(u) && /^(post_type=[\w-]+)?$/.test(rest)) {
					menuLinks.add(adminFile(u) + '|' + key + '|' + rest);
				}
			});
		}
		return menuLinks.has(file + '|' + page + '|' + args);
	}

	function match(href) {
		var u;
		try {
			u = new URL(href, location.href);
		} catch (e) {
			return null;
		}
		var file = adminFile(u);
		var page = file && routeKey(u.searchParams.get('page'));
		var r = page ? routes[page] : null;
		// pageLoad: the page changes wp-admin's own chrome in a way only the server can (Flux Admin without its app rail).
		if (!r || r.pageLoad) {
			return null;
		}
		// Links with other arguments (actions, nonces, record ids) are pages of their own. Arguments of the menu address
		// itself (edit.php?post_type=…) must be there. WordPress also opens every registered page under admin.php.
		var args = otherArgs(u, r);
		var own = Object.keys(r.args || {}).map(function (k) { return k + '=' + r.args[k]; }).sort().join('&');
		if (!(file === r.file && args === own) && !(file === 'admin.php' && !args) && !inMenu(file, page, args)) {
			return null;
		}
		if (r.slug && u.searchParams.get('page') !== r.slug) {
			u.searchParams.set('page', r.slug);
		}
		return { page: page, route: r, url: u, start: (r.startParam && u.searchParams.get(r.startParam)) || r.start || '' };
	}

	/** An address of wp-admin without its origin: "index.php", "edit.php?post_type=page". Empty: not in wp-admin. */
	function adminAddress(href) {
		var u = new URL(href, location.href);
		return adminFile(u) && adminFile(u) + u.search;
	}

	/** A page's own address. */
	function address(page, start) {
		var r = routes[page];
		var u = new URL(adminPath + r.file, location.href);
		Object.keys(r.args || {}).forEach(function (k) {
			u.searchParams.set(k, r.args[k]);
		});
		u.searchParams.set('page', r.slug || page);
		if (r.startParam && start) {
			u.searchParams.set(r.startParam, start);
		}
		return u;
	}

	/** A global, or a dotted path such as "wp.media". */
	function present(name) {
		return !!name.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, w);
	}
	function missing(r) {
		return (r.needs || []).filter(function (n) { return !present(n); });
	}
	/** The screen can open in this document, at once or after its page brought what is missing. */
	function canOpen(r) {
		if (r.needsElement && !d.getElementById(r.needsElement)) {
			return false;
		}
		return missing(r).every(function (n) { return (r.parts || []).indexOf(n) >= 0; });
	}
	/** It has to wait for that (a 'late' screen shows first). */
	function waits(r) {
		return !r.late && missing(r).length > 0;
	}

	/* ---------- bundles ---------- */
	var runtimes = {};
	var screenBundles = {};
	// Bundle ids can have several URLs across plugins. Warm the chunks relative to the
	// actual entry in use, even when that entry has already mounted another module.
	var entries = new Map();
	var hints = new Set();
	function hint(rel, href, as) {
		if (hints.has(href)) {
			return;
		}
		hints.add(href);
		var link = d.createElement('link');
		link.rel = rel;
		if (rel === 'preload') {
			link.as = as || 'style';
		}
		link.href = href;
		d.head.appendChild(link);
	}

	function runtime(r) {
		var id = r.bundle.id;
		var entry = entries.get(id) || new URL(r.bundle.entry, location.href);
		entries.set(id, entry);
		var chunks = cfg.chunks && cfg.chunks[id] && cfg.chunks[id][r.module];
		if (Array.isArray(chunks)) {
			chunks.forEach(function (file) {
				hint('modulepreload', new URL(file, entry).href);
			});
		}
		if (!runtimes[id]) {
			runtimes[id] = import(r.bundle.entry).then(function (ns) {
				// The shared plugin runtime (mode "screens") lives on globalThis; a FluxWP bundle exports its API.
				var api = r.bundle.screens ? w.FluxRuntime : ns && typeof ns.mount === 'function' ? ns : w.FluxModules;
				if (!api || typeof api.mount !== 'function' || typeof api.unmount !== 'function') {
					throw new Error('flx-screens: bundle without mount/unmount');
				}
				return api;
			});
			runtimes[id].catch(function () {
				delete runtimes[id];
				entries.delete(id);
			});
		}
		if (!r.bundle.screens) {
			return runtimes[id];
		}
		// A plugin's screens bundle registers its screens with the runtime when it runs (once per page).
		return runtimes[id].then(function (api) {
			var sid = r.bundle.screensId;
			if (!screenBundles[sid]) {
				screenBundles[sid] = api.has && api.has(r.module) ? Promise.resolve() : import(r.bundle.screens);
				screenBundles[sid].catch(function () {
					delete screenBundles[sid];
				});
			}
			return screenBundles[sid].then(function () {
				return api;
			});
		});
	}

	/** A plugin screens bundle's own stylesheet (beside the runtime's), loaded and on. */
	function screensCss(r) {
		if (!r.bundle.screensCss) {
			return Promise.resolve(null);
		}
		return ensureCss({ bundle: { css: r.bundle.screensCss, id: r.bundle.screensId } });
	}

	function cssLink(r) {
		var base = r.bundle.css.split('?')[0];
		var links = d.querySelectorAll('link[rel="stylesheet"]');
		for (var i = 0; i < links.length; i++) {
			if (links[i].href.split('?')[0] === base || links[i].dataset.flxBundle === r.bundle.id) {
				links[i].dataset.flxBundle = r.bundle.id;
				return links[i];
			}
		}
		return null;
	}

	/** The bundle's stylesheet, loaded and on; other bundles' sheets go off once the new screen shows. */
	function ensureCss(r) {
		var l = cssLink(r);
		if (l) {
			l.disabled = false;
			return Promise.resolve(l);
		}
		return new Promise(function (resolve) {
			l = d.createElement('link');
			l.rel = 'stylesheet';
			l.href = r.bundle.css;
			l.dataset.flxBundle = r.bundle.id;
			l.onload = l.onerror = function () {
				resolve(l);
			};
			d.head.appendChild(l);
		});
	}

	function onlyCss(r) {
		// Both the initial styles and each injected stylesheet are marked when they are used.
		d.querySelectorAll('link[data-flx-bundle]').forEach(function (link) {
			var id = link.dataset.flxBundle;
			link.disabled = id !== r.bundle.id && id !== r.bundle.screensId;
		});
		var own = (r.styles || []).map(fileOf);
		pageSheets.forEach(function (el, file) {
			sheetOn(el, own.indexOf(file) >= 0);
		});
		partSheets.forEach(function (p) {
			sheetOn(p.el, (r.parts || []).some(function (n) { return p.needs.indexOf(n) >= 0; }));
		});
	}

	/* A page's own classic stylesheets ('styles') and the ones its parts bring: on only while a screen uses them. */
	var pageSheets = new Map();
	var partSheets = [];
	function fileOf(href) {
		return new URL(href, location.href).href.split('?')[0];
	}
	function sheetOn(el, on) {
		if (el.dataset.flxMedia === undefined) {
			el.dataset.flxMedia = el.getAttribute('media') || 'all';
		}
		el.media = on ? el.dataset.flxMedia : 'not all';
	}
	/** Adds a stylesheet that is still off; resolves when it has loaded. */
	function addSheet(el) {
		var own = d.getElementById('flx-screens-css');
		sheetOn(el, false);
		return new Promise(function (resolve) {
			if (el.tagName === 'LINK') {
				el.onload = el.onerror = function () { resolve(el); };
			} else {
				resolve(el);
			}
			if (own) {
				own.parentNode.insertBefore(el, own);
			} else {
				d.head.appendChild(el);
			}
		});
	}
	function pageStyles(r) {
		return Promise.all((r.styles || []).map(function (href) {
			var file = fileOf(href);
			if (pageSheets.has(file)) {
				return pageSheets.get(file);
			}
			var l = d.createElement('link');
			l.rel = 'stylesheet';
			l.href = href;
			pageSheets.set(file, l);
			return addSheet(l);
		}));
	}
	/** The page that is open loaded its own ones itself. */
	function findPageStyles() {
		var files = {};
		Object.keys(routes).forEach(function (page) {
			(routes[page].styles || []).forEach(function (href) { files[fileOf(href)] = true; });
		});
		d.querySelectorAll('link[rel="stylesheet"][href]').forEach(function (l) {
			if (files[fileOf(l.href)]) {
				pageSheets.set(fileOf(l.href), l);
			}
		});
	}

	var scripts = {};
	/** Classic scripts a screen needs (world map data…), each once per page. */
	function loadScripts(r) {
		return Promise.all((r.scripts || []).map(function (src) {
			var base = src.split('?')[0];
			if (!scripts[base]) {
				var found = [].some.call(d.scripts, function (s) {
					return s.src && s.src.split('?')[0] === base;
				});
				scripts[base] = found ? Promise.resolve() : new Promise(function (resolve, reject) {
					var s = d.createElement('script');
					s.src = src;
					s.onload = resolve;
					s.onerror = function () {
						delete scripts[base];
						reject(new Error('flx-screens: ' + base));
					};
					d.body.appendChild(s);
				});
			}
			return scripts[base];
		}));
	}

	/* ---------- page parts (includes/screen-parts.php) ---------- */
	var parts = {};
	var partsQueue = Promise.resolve();
	var haveScripts = null;
	var haveStyles = null;

	/** The handle a tag of the parts page belongs to ("<handle>-js", "<handle>-js-extra"…). */
	function handleOf(el, list, ends) {
		for (var i = 0; i < ends.length; i++) {
			if (el.id && el.id.slice(-ends[i].length) === ends[i]) {
				var handle = el.id.slice(0, -ends[i].length);
				if (list.has(handle)) {
					return handle;
				}
			}
		}
		return '';
	}

	function runScript(from) {
		var s = d.createElement('script');
		[].forEach.call(from.attributes, function (a) {
			if (a.name !== 'async' && a.name !== 'defer' && a.name !== 'nonce') {
				s.setAttribute(a.name, a.value);
			}
		});
		if (scriptNonce) {
			s.nonce = scriptNonce;
		}
		if (!from.hasAttribute('src')) {
			s.textContent = from.textContent;
			d.body.appendChild(s);
			return Promise.resolve(true);
		}
		return new Promise(function (resolve) {
			s.onload = function () { resolve(true); };
			s.onerror = function () { resolve(false); };
			d.body.appendChild(s);
		});
	}

	function addParts(html, r) {
		var doc = new DOMParser().parseFromString(html, 'text/html');
		var info = doc.getElementById('flx-screen-parts');
		info = info && JSON.parse(info.textContent);
		// Signed out or switched account in another tab: this is not the user's page.
		if (!info || String(info.user) !== String(cfg.user)) {
			throw new Error('flx-screens: no page parts');
		}
		haveScripts = haveScripts || new Set((cfg.done || {}).s);
		haveStyles = haveStyles || new Set((cfg.done || {}).c);
		var newScripts = new Set(info.s.filter(function (h) { return !haveScripts.has(h); }));
		var newStyles = new Set(info.c.filter(function (h) { return !haveStyles.has(h); }));
		var editor = doc.getElementById('flx-parts-editor');
		if (editor && w.wp && w.wp.editor && w.wp.editor.getDefaultSettings) {
			editor = null;
		}

		var sheets = [];
		doc.querySelectorAll('link[rel="stylesheet"], style').forEach(function (el) {
			if (handleOf(el, newStyles, ['-inline-css', '-css'])) {
				var copy = d.importNode(el, true);
				partSheets.push({ el: copy, needs: r.parts || [] });
				sheets.push(addSheet(copy));
			}
		});
		doc.querySelectorAll('script[type="text/html"][id], script[type="text/template"][id]').forEach(function (el) {
			if (!d.getElementById(el.id)) {
				d.body.appendChild(d.importNode(el, true));
			}
		});
		var list = [];
		doc.querySelectorAll('script').forEach(function (el) {
			var type = (el.getAttribute('type') || '').toLowerCase();
			if (type && type !== 'text/javascript' && type !== 'application/javascript') {
				return;
			}
			var handle = handleOf(el, newScripts, ['-js-translations', '-js-extra', '-js-before', '-js-after', '-js']);
			// Scripts without a handle are the page's own (menu, theme…), except in the editor's block.
			if (handle || (editor && editor.contains(el) && !el.id)) {
				list.push({ el: el, handle: handle });
				if (el.hasAttribute('src') && !el.hasAttribute('crossorigin')) {
					hint('preload', el.getAttribute('src'), 'script');
				}
			}
		});
		return list.reduce(function (before, item) {
			return before.then(function () {
				return runScript(item.el);
			}).then(function (ok) {
				if (!ok) {
					newScripts.delete(item.handle);
				}
			});
		}, Promise.all(sheets)).then(function () {
			newScripts.forEach(function (h) { haveScripts.add(h); });
			newStyles.forEach(function (h) { haveStyles.add(h); });
			[].slice.call(editor ? editor.children : []).forEach(function (el) {
				if (el.tagName !== 'SCRIPT' && !(el.id && d.getElementById(el.id))) {
					d.body.appendChild(d.importNode(el, true));
				}
			});
			if (current) {
				onlyCss(current.route);
			}
			w.dispatchEvent(new Event('flx-screens:parts'));
		});
	}

	/** Brings what only this page loads into the document, once. */
	function loadParts(page) {
		if (!parts[page]) {
			var got = w.fetch(address(page).href, {
				credentials: 'same-origin', cache: 'no-store', redirect: 'error', headers: { 'X-Flux-Screen-Parts': '1' }
			}).then(function (res) {
				if (!res.ok) {
					throw new Error('flx-screens: page parts ' + res.status);
				}
				return res.text();
			});
			// One page at a time: two pages can bring the same script.
			parts[page] = Promise.all([got, partsQueue]).then(function (res) {
				return addParts(res[0], routes[page]);
			});
			partsQueue = parts[page].catch(function () {
				delete parts[page];
			});
		}
		return parts[page];
	}

	// The screen bundles and navigator may all get the same stale nonce at once.
	// Refresh once through WordPress, independent of any one screen's abort signal.
	var refreshing = null;
	var retryAfter = 0;
	function renewNonce() {
		if (refreshing) return refreshing;
		if (Date.now() < retryAfter) return Promise.resolve(null);
		var ajax = new URL(w.ajaxurl || 'admin-ajax.php', cfg.admin);
		if (ajax.origin !== location.origin) return Promise.resolve(null);
		ajax.searchParams.set('action', 'rest-nonce');
		refreshing = w.fetch(ajax.href, {
			credentials: 'same-origin', cache: 'no-store', redirect: 'error'
		}).then(function (response) {
			return response.ok ? response.text() : '';
		}).then(function (value) {
			var next = value.trim();
			if (!/^[a-zA-Z0-9]{10}$/.test(next) || next === api.nonce) return null;
			api.setNonce(next);
			return next;
		}).catch(function () { return null; }).then(function (next) {
			refreshing = null;
			if (!next) retryAfter = Date.now() + 30000;
			return next;
		});
		return refreshing;
	}

	async function screenFetch(url, init) {
		if (typeof url !== 'string' || !init || new URL(url, location.href).origin !== location.origin) {
			return w.fetch(url, init);
		}
		var headers = new Headers(init.headers);
		if (!headers.has('X-WP-Nonce')) return w.fetch(url, init);
		if (refreshing) await refreshing;
		var sent = api.nonce;
		headers.set('X-WP-Nonce', sent);
		// A tab opened by another account must be reloaded before it can resume.
		if (cfg.user) headers.set('X-Flux-Screen-User', String(cfg.user));
		var options = Object.assign({}, init, { headers: headers });
		var response = await w.fetch(url, options);
		if (response.status !== 403 || response.headers.get('X-Flux-Nonce-Invalid') !== '1' ||
			(init.signal && init.signal.aborted)) return response;
		var next = sent !== api.nonce ? api.nonce : await renewNonce();
		if (!next || next === sent || (init.signal && init.signal.aborted)) return response;
		headers.set('X-WP-Nonce', next);
		return w.fetch(url, options);
	}

	/* ---------- data ---------- */
	/** Store keys of the queries this screen starts with; every tab has its own. */
	function firstKeys(m) {
		var list = m.start === (m.route.start || '') ? m.route.preload : (m.route.tabs || {})[m.start];
		return (list || []).map(function (n) { return cfg.queries[n].key; });
	}
	function haveData(m) {
		return firstKeys(m).every(function (k) { return store().has(k); });
	}

	// A cached screen can paint immediately. React Query owns refresh on mount, including
	// invalidation after a mutation. Never block a return visit on a second navigator fetch.
	// Requests under way are shared with the screens (packages/graphql/src/store.ts), both ways.
	var inflight = w.__flxGqlInflight || (w.__flxGqlInflight = {});
	function prefetchData(m) {
		return fetchKeys(firstKeys(m));
	}
	function fetchKeys(keys) {
		var waiting = [];
		var items = [];
		keys.forEach(function (key) {
			if (inflight[key]) {
				waiting.push(inflight[key].catch(noop));
			} else if (!store().has(key)) {
				var at = key.indexOf(':');
				var vars = JSON.parse(key.slice(at + 1));
				items.push({ key: key, id: key.slice(0, at), name: queryNames[key], vars: Object.keys(vars).length ? vars : null });
			}
		});
		for (var i = 0; i < items.length; i += batch) {
			waiting.push(fetchBatch(items.slice(i, i + batch)));
		}
		return Promise.all(waiting);
	}
	var batch = cfg.batch || 10; // What the server takes in one request.
	function fetchBatch(items) {
		var url = new URL(cfg.graphql, location.href);
		url.searchParams.set('_locale', 'user');
		var generation = w.__flxGqlGeneration || 0;
		var p = screenFetch(url.toString(), {
			method: 'POST',
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/json',
				'X-WP-Nonce': api.nonce,
				'X-Flux-GraphQL-Operation': items.map(function (i) { return i.name; }).join(',')
			},
			body: JSON.stringify(items.map(function (i) {
				return i.vars ? { queryId: i.id, operationName: i.name, variables: i.vars } : { queryId: i.id, operationName: i.name };
			}))
		})
			.then(function (res) {
				return res.ok ? res.json() : null;
			})
			.then(function (list) {
				if (!Array.isArray(list) || generation !== (w.__flxGqlGeneration || 0)) {
					return;
				}
				list.forEach(function (res, n) {
					if (items[n] && res && res.data && !(res.errors && res.errors.length) && !store().has(items[n].key)) {
						var cache = store();
						cache.set(items[n].key, { data: res.data, at: Date.now() });
						if (cache.size > 300) {
							cache.delete(cache.keys().next().value);
						}
					}
				});
			})
			.catch(noop) // The screen asks again itself.
			.then(function () {
				items.forEach(function (i) {
					if (inflight[i.key] === p) {
						delete inflight[i.key];
					}
				});
			});
		items.forEach(function (i) {
			inflight[i.key] = p;
		});
		return p;
	}
	var queryNames = {};
	(cfg.queries || []).forEach(function (q) { queryNames[q.key] = q.name; });

	/** Gets a screen ready before the click. `sure`: the pointer rests on the link, larger downloads are worth it. */
	function prefetch(m, sure) {
		if (!cfg.on || !current || current.route.pageLoad || !canOpen(m.route) ||
			(w.navigator.connection && w.navigator.connection.saveData)) {
			return;
		}
		// Start the data request before the package claims the browser's connections.
		prefetchData(m);
		if (m.page === current.page) {
			return;
		}
		runtime(m.route).then(function (rt) {
			return typeof rt.preload === 'function' ? rt.preload(m.route.module) : null;
		}).catch(noop);
		loadScripts(m.route).catch(noop);
		pageStyles(m.route);
		if (!cssLink(m.route)) {
			hint('preload', m.route.bundle.css);
		}
		if (m.route.bundle.screensCss) {
			hint('preload', m.route.bundle.screensCss);
		}
		if (sure && waits(m.route)) {
			loadParts(m.page).catch(noop);
		}
	}

	/* ---------- page chrome ---------- */
	function swapClass(el, off, on) {
		if (off) {
			el.classList.remove(off);
		}
		if (on) {
			el.classList.add(on);
		}
	}

	function markMenu(m) {
		var menu = d.getElementById('adminmenu');
		if (!menu) {
			return;
		}
		var best = null;
		var anyLink = null;
		// Submenu items first: a top-level item links to the same page as its first submenu item.
		var links = [].slice.call(menu.querySelectorAll('.wp-submenu a[href]')).concat([].slice.call(menu.querySelectorAll('a.menu-top[href]')));
		for (var i = 0; i < links.length; i++) {
			// "#" links are in-page toggles (e.g. the "Other" row); they resolve to the current page and must never count as its menu link.
			if ((links[i].getAttribute('href') || '').charAt(0) === '#') {
				continue;
			}
			var x = match(links[i].href);
			if (!x || x.page !== m.page) {
				continue;
			}
			anyLink = anyLink || links[i];
			if (x.start === m.start) {
				best = links[i];
				break;
			}
		}
		markLink(best || anyLink);
	}

	/** The first link of the side menu that passes the test, submenu items first. */
	function menuLink(test) {
		var links = [].slice.call(d.querySelectorAll('#adminmenu .wp-submenu a[href]')).concat([].slice.call(d.querySelectorAll('#adminmenu a.menu-top[href]')));
		return links.filter(test)[0] || null;
	}

	/** Makes a link of the side menu the current one. */
	function markLink(best) {
		var menu = d.getElementById('adminmenu');
		if (!best || !menu) {
			return;
		}
		[].forEach.call(menu.querySelectorAll('li.current, a.current'), function (el) {
			el.classList.remove('current');
			el.removeAttribute('aria-current');
		});
		[].forEach.call(menu.querySelectorAll('li.wp-has-current-submenu, a.wp-has-current-submenu'), function (el) {
			el.classList.remove('wp-has-current-submenu', 'wp-menu-open');
			el.classList.add('wp-not-current-submenu');
		});
		var top = best.closest('li.menu-top');
		var inSub = !!best.closest('.wp-submenu');
		if (inSub) {
			best.classList.add('current');
			best.setAttribute('aria-current', 'page');
			best.parentNode.classList.add('current');
		}
		if (top) {
			var topA = top.querySelector(':scope > a');
			if (top.classList.contains('wp-has-submenu')) {
				[top, topA].forEach(function (el) {
					if (el) {
						el.classList.remove('wp-not-current-submenu');
						el.classList.add('wp-has-current-submenu', 'wp-menu-open');
					}
				});
			} else {
				top.classList.add('current');
				if (topA) {
					topA.classList.add('current');
					topA.setAttribute('aria-current', 'page');
				}
			}
		}
		// Lets the admin chrome (Flux Admin) repaint, e.g. open the group of the new current item.
		try {
			d.dispatchEvent(new CustomEvent('flx:menu-marked'));
		} catch (e) {}
	}

	var bar = null;
	var barTimer = 0;
	var loading = false;
	function progress(on) {
		loading = on;
		if (!bar) {
			bar = d.createElement('div');
			bar.className = 'flx-screens-bar';
			bar.setAttribute('role', 'progressbar');
			bar.setAttribute('aria-label', cfg.i18n.loading);
			d.body.appendChild(bar);
		}
		clearTimeout(barTimer);
		if (on) {
			barTimer = setTimeout(function () {
				bar.style.transition = 'none';
				bar.style.width = '0';
				void bar.offsetWidth;
				bar.style.transition = '';
				bar.classList.add('is-on');
				bar.style.width = '70%';
			}, 120);
		} else if (bar.classList.contains('is-on')) {
			bar.style.width = '100%';
			barTimer = setTimeout(function () {
				bar.classList.remove('is-on');
			}, 200);
		}
	}

	var live = null;
	function announce(text) {
		if (!live) {
			live = d.createElement('div');
			live.className = 'flx-screens-live';
			live.setAttribute('aria-live', 'polite');
			d.body.appendChild(live);
		}
		live.textContent = text;
	}

	/* ---------- navigation ---------- */
	/** How long the old screen stays while the new one's first data is on its way: as long as a slow server needs… */
	var DATA_MS = 6000;
	/** …and, once mounted, while it still shows a placeholder: with its first data here, or without. */
	var PAINT_MS = 2500;
	var PLACEHOLDER_MS = 150;
	/** A screen that used PAINT_MS up (a part of it waits for another server) is not waited for again in this tab. */
	var SLOW_MS = 300;
	var PLACEHOLDERS = '.loading, [data-slot="skeleton"]';
	var current = null;
	var seq = 0;
	var position = 0;
	var restoring = false;
	function historyIndex() {
		// Editors sometimes replace history.state when updating filters or a record ID.
		var entry = w.navigation && w.navigation.currentEntry;
		return entry ? entry.index : (w.history.state || {}).flxPos;
	}
	/** Scroll position of the history entries left in place, for Back and Forward. */
	var scrolls = {};

	function mountOptions(m) {
		var o = Object.assign({}, cfg.opts, m.route.opts);
		o.module = m.route.module;
		o.nonce = api.nonce;
		o.startPage = m.start;
		o.learn = { url: cfg.learn, key: m.route.module + '|' + m.start, known: firstKeys(m) };
		return o;
	}

	function delay(ms) {
		return new Promise(function (resolve) { setTimeout(resolve, ms); });
	}

	function placeholder(el) {
		return [].some.call(el.querySelectorAll(PLACEHOLDERS), function (x) { return x.getClientRects().length > 0; });
	}
	/** Resolves when the screen has painted something that is not a placeholder (true), or after `max` ms (false). */
	function settled(el, max, token) {
		return new Promise(function (resolve) {
			var t0 = Date.now();
			var calm = 0;
			(function check() {
				// The container's own <noscript> is not content.
				var ok = !!el.querySelector(':scope > :not(noscript)') && (el.textContent || '').trim().length > 0 && !placeholder(el);
				calm = ok ? calm + 1 : 0;
				if (token !== seq || calm >= 2 || Date.now() - t0 > max) {
					resolve(token !== seq || calm >= 2);
					return;
				}
				requestAnimationFrame(check);
			})();
		});
	}
	function slowScreens(add) {
		var out = {};
		try {
			out = JSON.parse(w.sessionStorage.getItem('flx-screens-slow') || '{}');
			if (add) {
				out[add] = 1;
				w.sessionStorage.setItem('flx-screens-slow', JSON.stringify(out));
			}
		} catch (e) { /* no storage */ }
		return out;
	}

	function theme(m, el) {
		var t = m.route.opts && m.route.opts.theme ? m.route.opts.theme : 'admin';
		if (m.route.themeStorage) {
			try {
				t = localStorage.getItem(m.route.themeStorage) || 'auto';
			} catch (e) {
				t = 'auto';
			}
		}
		if (t === 'admin') {
			t = d.documentElement.classList.contains('flxa-dark') ? 'dark' : 'light';
		}
		if (t === 'auto') {
			t = w.matchMedia && w.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		}
		el.dataset.theme = t;
	}

	function isFull(r) {
		return r.layout === 'full';
	}

	function pushScreen(m) {
		scrolls[position] = w.scrollY;
		w.history.pushState({ flxScreen: 1, flxPos: position + 1 }, '', m.url.href);
		position = historyIndex();
		delete scrolls[position]; // Entries ahead are gone.
	}

	/** Makes `el` the screen of this page. `top`: where to scroll; undefined leaves the page where it is. */
	function commitScreen(m, el, rt, top) {
		if (current.host) {
			leaveHost(el);
		}
		swapClass(d.body, current.route.hook, m.route.hook);
		swapClass(d.body, current.route.bodyClass, m.route.bodyClass);
		d.documentElement.classList.toggle('flx-screen-full', isFull(m.route));
		d.title = m.route.title;
		markMenu(m);
		current = { page: m.page, start: m.start, route: m.route, el: el, rt: rt };
		if (loading) {
			progress(false);
		}
		try {
			d.dispatchEvent(new CustomEvent('flx-screens:navigate', { detail: { page: m.page, route: m.route, el: el } }));
		} catch (e) { /* old browsers */ }
		if (el.classList.contains('is-incoming')) {
			// The admin chrome has its new size now: take it before showing, so that nothing slides in.
			void el.offsetWidth;
			el.classList.remove('is-incoming');
		}
		if (top !== undefined) {
			w.scrollTo(0, top);
			try {
				el.focus({ preventScroll: true });
			} catch (e) { /* old browsers */ }
		}
		announce(m.route.title);
		visited(m);
		warmSoon();
		if (m.route.late && missing(m.route).length) {
			(w.requestIdleCallback || setTimeout)(function () {
				if (current.page === m.page && missing(m.route).length) {
					loadParts(m.page).catch(noop);
				}
			}, w.requestIdleCallback ? { timeout: 1500 } : 300);
		}
	}

	// A module opts in per mounted root. Its resolver identifies the child view;
	// the navigator still validates the parent menu page, permissions and dependencies.
	var sectionRouters = new Map();
	function sectionTarget(m) {
		var router = sectionRouters.get(current.el);
		if (!router || !m || current.route.pageLoad || m.route.module !== current.route.module) {
			return null;
		}
		var href = router.resolve(m.url);
		var target = href && match(href);
		return target && target.route.module === current.route.module ? target : null;
	}

	function showSection(m, push, focus) {
		++seq; // Cancel a pending cross-package navigation, including its deferred mount.
		clearTimeout(hoverTimer);
		if (loading) {
			progress(false);
			onlyCss(current.route);
		}
		if (push) {
			pushScreen(m);
		} else if (location.href !== m.url.href) {
			w.history.replaceState(w.history.state, '', m.url.href);
		}
		sectionRouters.get(current.el).show(m.url.hash, m.start, push && !focus);
		if (focus || m.page !== current.page || m.start !== current.start) {
			commitScreen(m, current.el, current.rt, focus ? 0 : undefined);
		}
	}

	/** A section whose first data is not here yet: the open one stays until it is. */
	function openSection(m, push, focus) {
		if (haveData(m)) {
			showSection(m, push, focus);
			return;
		}
		var token = ++seq;
		clearTimeout(hoverTimer);
		progress(true);
		markMenu(m);
		Promise.race([prefetchData(m), delay(DATA_MS)]).then(function () {
			if (token === seq) {
				showSection(m, push, focus);
			}
		});
	}

	function syncSections() {
		var router = current && !current.route.pageLoad && sectionRouters.get(current.el);
		if (!router) {
			return;
		}
		var url = new URL(location.href);
		if (routeKey(url.searchParams.get('page')) !== current.page) {
			return;
		}
		// Only the initial PHP-rendered entry may contain legacy record arguments.
		var href = router.resolve(url, true);
		var m = href && match(href);
		if (m && m.route.module === current.route.module && m.url.href !== location.href) {
			if (canOpen(m.route) && !waits(m.route)) {
				showSection(m, false, false);
			} else {
				location.replace(m.url.href);
			}
		}
	}

	/** Where the next screen goes: inline ones share the .wrap of the page, full ones stand beside it. */
	function place(route, from) {
		if (from.host) {
			var page = d.createElement('div');
			page.className = 'wrap flx-screen-wrap';
			from.el.appendChild(page);
			// Where it will stand once the page has stepped aside: a screen that fills the window measures that when it mounts.
			var area = d.getElementById('wpcontent');
			if (area) {
				page.style.cssText = 'position:absolute;left:0;right:0;top:0';
				var inner = parseFloat(w.getComputedStyle(area).paddingTop) + parseFloat(w.getComputedStyle(from.el).paddingTop);
				var now = page.getBoundingClientRect().top - parseFloat(w.getComputedStyle(page).marginTop);
				page.style.top = area.getBoundingClientRect().top + inner - now + 'px';
			}
			return { wrap: page, host: isFull(route) ? from.el : page };
		}
		var wrap = isFull(from.route) ? d.querySelector('#wpbody-content > .flx-screen-wrap') : from.el.parentNode;
		if (!wrap && !isFull(route)) {
			wrap = d.createElement('div');
			wrap.className = 'wrap flx-screen-wrap';
			from.el.parentNode.insertBefore(wrap, from.el);
		}
		return { wrap: wrap, host: isFull(route) ? (wrap || from.el).parentNode : wrap };
	}

	function navigate(m, push, top) {
		var token = ++seq;
		var from = current;
		var started = Date.now();
		progress(true);
		if (push) {
			// Screens read their own arguments from the address when they mount.
			pushScreen(m);
		}
		markMenu(m); // The click is answered at once; the screen follows.
		var data = prefetchData(m);
		var code = runtime(m.route).then(function (rt) {
			// The screen's code before it mounts: it paints once, with content.
			return typeof rt.preload === 'function' ? rt.preload(m.route.module).then(function () { return rt; }) : rt;
		});
		return Promise.all([
			code, from.rt, ensureCss(m.route), screensCss(m.route), pageStyles(m.route), loadScripts(m.route),
			waits(m.route) ? loadParts(m.page) : null
		]).then(function (res) {
			if (waits(m.route)) {
				throw new Error('flx-screens: ' + missing(m.route).join());
			}
			// Slow data: show the new screen with its own placeholders rather than the old one for seconds.
			return Promise.race([data, delay(Math.max(0, started + DATA_MS - Date.now()))]).then(function () { return res; });
		}).then(function (res) {
			if (token !== seq) {
				return;
			}
			var rt = res[0];
			var el = d.createElement('div');
			var id = m.route.containerId || 'flx-screen-' + m.page.replace(/[^\w-]/g, '');
			el.id = d.getElementById(id) ? 'flx-incoming-' + token : id;
			el.className = 'flx-screen is-incoming';
			el.dataset.layout = isFull(m.route) ? 'full' : 'inline';
			el.tabIndex = -1;
			theme(m, el);
			var spot = place(m.route, from);
			spot.host.appendChild(el);
			rt.mount(el, mountOptions(m));
			var name = m.page + '|' + m.start;
			var data = haveData(m);
			return settled(el, !data ? PLACEHOLDER_MS : slowScreens()[name] ? SLOW_MS : PAINT_MS, token).then(function (calm) {
				if (token !== seq) {
					rt.unmount(el);
					el.parentNode.removeChild(el);
					if (from.host && spot.wrap.parentNode) {
						spot.wrap.parentNode.removeChild(spot.wrap);
					}
					return;
				}
				if (data && !calm) {
					slowScreens(name);
				}
				onlyCss(m.route);
				if (!from.host) {
					try {
						res[1].unmount(from.el);
					} catch (e) { /* the old screen is removed anyway */ }
					if (from.el.parentNode) {
						from.el.parentNode.removeChild(from.el);
					}
				}
				el.id = id;
				if (spot.wrap) {
					spot.wrap.removeAttribute('style');
					spot.wrap.className = 'wrap flx-screen-wrap' + (m.route.wrapClass && !isFull(m.route) ? ' ' + m.route.wrapClass : '');
				}
				commitScreen(m, el, Promise.resolve(rt), top || 0);
				syncSections();
				if (from.host) {
					w.dispatchEvent(new Event('resize')); // The page around the screen has changed.
				}
			});
		});
	}

	/* ---------- WordPress's own pages ---------- */
	/* Its content steps aside for the screen and is kept for a while: "Dashboard" and Back show it again at once. */
	var HOST_MS = 5 * 60 * 1000;
	var HOST_CLASS = /^(post-type|taxonomy)-|-php$/;
	var kept = null;

	function leaveHost(el) {
		var content = current.el;
		var area = d.getElementById('wpcontent');
		var mine = el.closest('.flx-screen-wrap') || el;
		var aside = function (parent, stay) {
			return [].filter.call(parent.children, function (x) { return !stay(x) && x.tagName !== 'SCRIPT'; });
		};
		kept = {
			address: current.address,
			title: d.title,
			at: current.at,
			top: scrolls[position - 1] || 0,
			classes: [].filter.call(d.body.classList, function (c) { return HOST_CLASS.test(c); }),
			content: aside(content, function (x) { return x === mine || x === el || x.classList.contains('flx-screen-wrap'); }),
			// Flux Admin's dashboard header stands before #wpbody.
			before: area ? aside(area, function (x) { return x.id === 'wpadminbar' || x.id === 'wpbody'; }) : [],
			current: current
		};
		kept.content.concat(kept.before).forEach(function (x) { x.parentNode.removeChild(x); });
		kept.classes.forEach(function (c) { d.body.classList.remove(c); });
		d.body.classList.add('flx-screen-page');
	}

	function canReturn(href) {
		return !!kept && !!current && !current.host && Date.now() - kept.at < HOST_MS && adminAddress(href) === kept.address;
	}

	/** Shows the WordPress page this document was loaded with again. */
	function returnToHost(push, top) {
		var from = current;
		var page = kept;
		var content = page.current.el;
		++seq;
		clearTimeout(hoverTimer);
		if (push) {
			scrolls[position] = w.scrollY;
			w.history.pushState({ flxScreen: 1, flxPos: position + 1 }, '', new URL(adminPath + page.address, location.href).href);
			position = historyIndex();
			delete scrolls[position];
		}
		from.rt.then(function (rt) { rt.unmount(from.el); }).catch(noop).then(function () {
			if (from.el.parentNode) {
				from.el.parentNode.removeChild(from.el);
			}
		});
		from.el.hidden = true;
		content.querySelectorAll(':scope > .flx-screen-wrap').forEach(function (x) {
			if (!x.contains(from.el)) {
				content.removeChild(x);
				return;
			}
			x.hidden = true;
			from.rt.catch(noop).then(function () { setTimeout(function () { x.parentNode && x.parentNode.removeChild(x); }, 0); });
		});
		page.content.forEach(function (x) { content.appendChild(x); });
		var body = d.getElementById('wpbody');
		page.before.forEach(function (x) { body.parentNode.insertBefore(x, body); });
		swapClass(d.body, from.route.hook, '');
		swapClass(d.body, from.route.bodyClass, '');
		d.body.classList.remove('flx-screen-page');
		page.classes.forEach(function (c) { d.body.classList.add(c); });
		d.documentElement.classList.remove('flx-screen-full');
		d.title = page.title;
		current = page.current;
		kept = null;
		onlyCss(current.route);
		markLink(menuLink(function (a) { return adminAddress(a.href) === current.address; }));
		progress(false);
		try {
			d.dispatchEvent(new CustomEvent('flx-screens:navigate', { detail: { page: current.address, route: current.route, el: content } }));
		} catch (e) { /* old browsers */ }
		w.scrollTo(0, top || 0);
		announce(d.title);
		warmSoon();
	}
	/** Something typed on a WordPress page is only lost with the browser's own question. */
	function watchHost(el) {
		var typed = function (e) {
			if (current.host && e.isTrusted && el.contains(e.target) && !(e.target.matches && e.target.matches('[type="search"], [name="s"]'))) {
				current.typed = true;
			}
		};
		el.addEventListener('input', typed, true);
		el.addEventListener('change', typed, true);
	}

	function openScreen(m, push, top) {
		clearTimeout(hoverTimer);
		var task = navigate(m, push, top);
		var token = seq;
		task.catch(function () {
			// An older import failing after a later click/back must not redirect the active page.
			if (token === seq) {
				location.reload(); // The address is already the new screen's.
			}
		});
	}

	function go(href, push) {
		// Leaving a pageLoad screen also loads the page: its body classes (app rail) must not stay behind.
		if (!cfg.on || !current || current.route.pageLoad || current.typed) {
			return false;
		}
		// A different package may already have pushed its address while the old screen is still
		// visible. Resolve its local links against the mounted screen in that case.
		if (typeof href === 'string' && href.indexOf('#/') === 0 && sectionRouters.has(current.el)) {
			var local = address(current.page, current.start);
			local.hash = href;
			href = local.href;
		}
		var m = match(href);
		var section = sectionTarget(m);
		var focus = section && !m.url.hash;
		m = section || m;
		if (!m && canReturn(href) && !new URL(href, location.href).hash) {
			if (!w.dispatchEvent(new Event('flx-screens:before', { cancelable: true }))) {
				return false;
			}
			returnToHost(push !== false);
			return true;
		}
		if (!m || !canOpen(m.route)) {
			return false;
		}
		var here = new URL(location.href);
		if (m.page === current.page) {
			var exact = m.url.pathname === here.pathname && m.url.search === here.search;
			var open = exact ? m : match(here.href);
			if (open && open.page === m.page && open.start === m.start) {
				// The screen that is already open.
				if (m.url.hash === here.hash) {
					return true;
				}
				if (!section && m.url.hash) {
					if (exact) {
						return false; // The browser follows a hash link itself.
					}
					location.hash = m.url.hash;
					return true;
				}
				// Its own link while it shows something deeper (#/list/3): it starts again.
			}
		}
		if (!w.dispatchEvent(new Event('flx-screens:before', { cancelable: true }))) {
			return false; // Let the browser's beforeunload guard handle an unsaved form.
		}
		if (section) {
			openSection(m, push !== false, focus);
		} else {
			openScreen(m, push !== false);
		}
		return true;
	}

	var api = {
		nonce: cfg.nonce,
		fetch: screenFetch,
		bindSections: cfg.on ? function (el, router) {
			sectionRouters.set(el, router);
			if (current && current.el === el) {
				syncSections();
			}
			return function () { sectionRouters.delete(el); };
		} : undefined,
		go: function (href) {
			return go(href, true);
		},
		setNonce: function (n) {
			if (n) {
				api.nonce = n;
			}
		},
		prefetch: function (href) {
			var m = match(href);
			if (m) {
				prefetch(m);
			}
		},
		/** Whether a global of wp-admin ("wp.media") is here or can be brought by need(). */
		can: function (name) {
			return present(name) || (!!current && (current.route.parts || []).indexOf(name) >= 0);
		},
		/** Brings a global the open screen named in 'needs' / 'wants'; resolves to whether it is there. */
		need: function (name) {
			if (present(name) || !api.can(name)) {
				return Promise.resolve(present(name));
			}
			return loadParts(current.page).catch(noop).then(function () { return present(name); });
		}
	};
	w.FlxScreens = api;

	function start() {
		markOwn(d.querySelectorAll('#adminmenu a[href], #wpadminbar a[href]'));
		if (cfg.host) {
			startHost();
			return;
		}
		var r = routes[cfg.current];
		var el = d.getElementById(cfg.el);
		if (!r || !el) {
			return;
		}
		var here = match(location.href);
		var rt = Promise.resolve(r.bundle.screens ? w.FluxRuntime : w.FluxModules).then(function (x) {
			if (!x || typeof x.unmount !== 'function') {
				throw new Error('flx-screens: current bundle cannot unmount');
			}
			return x;
		});
		rt.catch(function () {
			cfg.on = false;
		});
		runtimes[r.bundle.id] = runtimes[r.bundle.id] || rt;
		entries.set(r.bundle.id, new URL(r.bundle.entry, location.href));
		d.querySelectorAll('link[rel="modulepreload"]').forEach(function (link) {
			hints.add(link.href);
		});
		findPageStyles();
		current = { page: cfg.current, start: here ? here.start : r.start || '', route: r, el: el, rt: rt };
		w.history.replaceState({ flxScreen: 1, flxPos: 0 }, '', location.href);
		position = historyIndex();
		cssLink(r);
		if (r.bundle.screensCss) {
			cssLink({ bundle: { css: r.bundle.screensCss, id: r.bundle.screensId } });
		}
		syncSections();
		if (here) {
			visited(here);
		}
		warmSoon();
	}

	/**
	 * Opened with a page load from another page of the panel: Flux Admin's page change (assets/css/admin.css) can show
	 * the old page a little longer, so this screen appears with its content too and not as an empty page first.
	 * The first frame can come before DOMContentLoaded, that is before start().
	 */
	var HOLD_MS = 1500;
	function holdOldPage(e) {
		var html = d.documentElement;
		var change = e.viewTransition;
		var el = d.getElementById(cfg.el);
		if (!change || !el || !html.classList.contains('flxa-html')) {
			return;
		}
		var here = match(location.href);
		var name = cfg.current + '|' + (here ? here.start : '');
		function show() {
			html.classList.remove('flxa-hold');
		}
		html.classList.add('flxa-hold');
		change.finished.then(show, show);
		settled(el, slowScreens()[name] ? SLOW_MS : HOLD_MS, seq).then(function (ok) {
			if (!ok) {
				slowScreens(name);
			}
			show();
			change.skipTransition();
		});
	}
	if (!cfg.host) {
		w.addEventListener('pagereveal', holdOldPage, { once: true });
	}

	function startHost() {
		var el = d.getElementById('wpbody-content');
		if (!el || !d.getElementById('adminmenu')) {
			return;
		}
		current = {
			host: true, page: '', start: '', el: el, at: Date.now(), address: adminAddress(location.href),
			route: { hook: '', bundle: {} }, rt: Promise.resolve({ unmount: noop })
		};
		w.history.replaceState(Object.assign({}, w.history.state, { flxScreen: 1, flxPos: 0 }), '', location.href);
		position = historyIndex();
		watchHost(el);
		warmSoon();
	}

	/* ---------- screens fetched ahead ---------- */
	/* What a click will most likely open, one small request at a time while the page is idle: the screens this user opens
	   most, then the neighbours in the menu, then the first screens of the menu. */
	var WARM_SCREENS = 24;
	var WARM_QUERIES = Math.min(8, batch);
	var warmFails = 2;
	var visitKey = 'flx-screens-visits:' + cfg.user;
	var warmTimer = 0;
	var warming = false;
	var warmed = {};
	function visits() {
		try {
			return JSON.parse(w.localStorage.getItem(visitKey) || '{}') || {};
		} catch (e) {
			return {};
		}
	}
	/** Counts fade by half every week, so the list follows what the user does now. */
	function weight(v) {
		return v[0] * Math.pow(0.5, (Date.now() - v[1]) / 604800000);
	}
	function visited(m) {
		var all = visits();
		var key = m.page + '|' + m.start;
		all[key] = [(all[key] ? weight(all[key]) : 0) + 1, Date.now()];
		var keys = Object.keys(all).sort(function (a, b) { return weight(all[b]) - weight(all[a]); }).slice(0, 40);
		try {
			w.localStorage.setItem(visitKey, JSON.stringify(keys.reduce(function (o, k) { o[k] = all[k]; return o; }, {})));
		} catch (e) { /* no storage */ }
	}
	function warmList() {
		var out = [];
		var seen = {};
		function add(m) {
			var key = m && m.page + '|' + m.start;
			if (m && !seen[key] && !(m.page === current.page && m.start === current.start) && canOpen(m.route)) {
				seen[key] = true;
				out.push(m);
			}
		}
		var often = visits();
		Object.keys(often).sort(function (a, b) { return weight(often[b]) - weight(often[a]); }).slice(0, WARM_SCREENS).forEach(function (k) {
			var at = k.indexOf('|');
			var page = k.slice(0, at);
			if (has(routes, page)) {
				add(match(address(page, k.slice(at + 1)).href));
			}
		});
		var near = d.querySelectorAll('#adminmenu li.wp-has-current-submenu .wp-submenu a[href], #adminmenu a.menu-top[href]');
		[].forEach.call(near, function (a) {
			if ((a.getAttribute('href') || '').charAt(0) !== '#') {
				add(match(a.href));
			}
		});
		return out.slice(0, WARM_SCREENS);
	}
	/** Links opened in place are not for the browser's own prerendering (Flux Admin, flxa_fast_nav()). */
	function markOwn(list) {
		[].forEach.call(list, function (a) {
			var own = cfg.on && !!match(a.href);
			if (own !== a.hasAttribute('data-flx-screen')) {
				a.toggleAttribute('data-flx-screen', own);
			}
		});
	}
	function warmSoon() {
		clearTimeout(warmTimer);
		if (!cfg.on || (w.navigator.connection && w.navigator.connection.saveData)) {
			return;
		}
		warmTimer = setTimeout(function () {
			(w.requestIdleCallback || setTimeout)(warm, w.requestIdleCallback ? { timeout: 3000 } : 0);
		}, 1200);
	}
	function warm() {
		if (warming || !current || current.route.pageLoad || d.hidden || loading || warmFails <= 0) {
			return;
		}
		var keys = [];
		var next = [];
		warmList().some(function (m) {
			var name = m.page + '|' + m.start;
			if (warmed[name]) {
				return false;
			}
			var need = firstKeys(m).filter(function (k) { return !store().has(k) && keys.indexOf(k) < 0; });
			if (next.length && keys.length + need.length > WARM_QUERIES) {
				return true;
			}
			keys = keys.concat(need);
			next.push(m);
			return keys.length >= WARM_QUERIES;
		});
		if (!next.length) {
			return;
		}
		warming = true;
		var t0 = Date.now();
		fetchKeys(keys).then(function () {
			next.forEach(function (m) { warmed[m.page + '|' + m.start] = true; });
			if (keys.length && !keys.some(function (k) { return store().has(k); })) {
				warmFails--;
			}
			// The code too, one screen after the other: a chunk is parsed when nothing else runs.
			return next.reduce(function (before, m) {
				return before.then(function () {
					return runtime(m.route).then(function (rt) {
						return typeof rt.preload === 'function' ? rt.preload(m.route.module) : null;
					}).catch(noop);
				});
			}, Promise.resolve());
		}).then(function () {
			warming = false;
			// Never more than half of the time on a slow server.
			setTimeout(warmSoon, keys.length ? Math.min(8000, Date.now() - t0) : 0);
		});
	}
	d.addEventListener('visibilitychange', function () {
		if (!d.hidden && current) {
			warmSoon();
		}
	});

	d.addEventListener('click', function (e) {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
			return;
		}
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) {
			return;
		}
		var raw = a.getAttribute('href');
		if (raw === '#') {
			return;
		}
		if (/[?&]action=logout(&|$)/.test(raw)) {
			leaving = true;
			forget();
			return;
		}
		var local = current && sectionRouters.has(current.el) && current.el.contains(a) && raw.indexOf('#/') === 0;
		if (go(local ? raw : a.href, true)) {
			e.preventDefault();
		}
	});

	var hoverTimer = 0;
	function onHover(e) {
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		clearTimeout(hoverTimer);
		if (a) {
			markOwn([a]);
		}
		if (!a || !cfg.on || !current || (a.target && a.target !== '_self') || a.hasAttribute('download')) {
			return;
		}
		hoverTimer = setTimeout(function () {
			var m = match(a.href);
			if (!m || (m.page === current.page && m.start === current.start)) {
				return;
			}
			prefetch(m);
			if (waits(m.route)) {
				hoverTimer = setTimeout(function () { prefetch(m, true); }, 120);
			}
		}, 60);
	}
	function cancelHover(e) {
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		if (a && !a.contains(e.relatedTarget)) {
			clearTimeout(hoverTimer);
		}
	}
	d.addEventListener('pointerout', cancelHover, { passive: true });
	d.addEventListener('focusout', cancelHover);
	d.addEventListener('touchcancel', cancelHover, { passive: true });
	d.addEventListener('pointerover', onHover, { passive: true });
	// Pressed: the click follows in a moment.
	d.addEventListener('pointerdown', function (e) {
		var a = e.button === 0 && e.target && e.target.closest ? e.target.closest('a[href]') : null;
		var m = a && cfg.on && current && !current.typed && (!a.target || a.target === '_self') ? match(a.href) : null;
		if (m && !(m.page === current.page && m.start === current.start)) {
			clearTimeout(hoverTimer);
			prefetch(m, true);
		}
	}, { passive: true });
	d.addEventListener('focusin', onHover);
	d.addEventListener('touchstart', onHover, { passive: true });

	w.addEventListener('popstate', function () {
		if (!current) {
			return;
		}
		var index = historyIndex();
		if (restoring) {
			restoring = false;
			if (index === position) {
				return;
			}
		}
		var m = match(location.href);
		if (!m) {
			if (current.host && adminAddress(location.href) === current.address) {
				// Back on the page itself while a screen was still on its way.
				if (typeof index === 'number') {
					position = index;
				}
				++seq;
				progress(false);
				onlyCss(current.route);
				markLink(menuLink(function (a) { return adminAddress(a.href) === current.address; }));
				return;
			}
			if (canReturn(location.href) && w.dispatchEvent(new Event('flx-screens:before', { cancelable: true }))) {
				var back = scrolls[index];
				if (typeof index === 'number') {
					position = index;
				}
				returnToHost(false, back);
				return;
			}
			location.reload();
			return;
		}
		var section = sectionTarget(m);
		if (section) {
			m = section;
		}
		if (!section && m.page === current.page && m.start === current.start) {
			// This may be Back while the next page is still loading.
			if (typeof index === 'number') {
				position = index;
			}
			++seq;
			clearTimeout(hoverTimer);
			progress(false);
			onlyCss(current.route);
			markMenu(current);
			return;
		}
		if (!cfg.on || current.route.pageLoad || current.typed || !canOpen(m.route)) {
			if (section && m.url.href !== location.href) {
				location.replace(m.url.href);
			} else {
				location.reload();
			}
			return;
		}
		if (!w.dispatchEvent(new Event('flx-screens:before', { cancelable: true }))) {
			// Back/Forward already changed the URL. Restore the editor's actual entry on cancel.
			var delta = position - index;
			if (!delta) {
				location.reload();
				return;
			}
			if (!w.confirm(cfg.i18n.leave)) {
				++seq;
				progress(false);
				onlyCss(current.route);
				markMenu(current);
				restoring = true;
				w.history.go(delta);
				return;
			}
		}
		var top = scrolls[index];
		if (typeof index === 'number') {
			scrolls[position] = w.scrollY;
			position = index;
		}
		if (section) {
			openSection(m, false, false);
		} else {
			openScreen(m, false, top);
		}
	});

	// Module scripts (the bundle) run before DOMContentLoaded, after this classic script.
	if (d.readyState === 'loading') {
		d.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
})(window, document);
