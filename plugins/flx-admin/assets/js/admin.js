/* Flux Admin · panel davranışları: tema, yan panel, alt menü akordeonu, komut paleti, canlı rozetler, PWA. */
/* global FLXA, jQuery */
(function () {
	'use strict';
	/* iOS Safari user-scalable=no'yu yok sayar: panelde iki parmakla yakınlaştırmayı engelle. */
	document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
	if (!window.FLXA) return;
	var B = window.FLXA;
	var T = B.i18n || {};
	var d = document;
	var html = d.documentElement;

	function $(s, r) { return (r || d).querySelector(s); }
	function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
	function el(tag, attrs, kids) {
		var n = d.createElement(tag);
		Object.keys(attrs || {}).forEach(function (k) {
			if (k === 'html') n.innerHTML = attrs[k];
			else if (k === 'text') n.textContent = attrs[k];
			else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), attrs[k]);
			else n.setAttribute(k, attrs[k]);
		});
		(kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? d.createTextNode(c) : c); });
		return n;
	}
	function post(action, data) {
		var f = new FormData();
		f.append('action', action);
		f.append('nonce', B.nonce);
		Object.keys(data || {}).forEach(function (k) { f.append(k, data[k]); });
		return fetch(B.ajax, { method: 'POST', body: f, credentials: 'same-origin' });
	}
	var toastTimer;
	function toast(msg) {
		var t = $('#flxa-toast');
		if (!t) return;
		t.textContent = msg;
		t.hidden = false;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
	}

	/* ───────── Tema: tıkla = açık ↔ koyu; menüden Açık / Koyu / Sistem ───────── */
	/* Eski üçlü döngüde (otomatik → açık → koyu) sistem koyuyken iki tıklama görünürde hiçbir şey değiştirmiyordu. */
	var mode = B.mode || 'auto';
	var sysDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
	var modeBtn = '[data-flxa-mode], #wp-admin-bar-flxa-mode > .ab-item';
	function effDark() { return mode === 'dark' || (mode === 'auto' && !!sysDark && sysDark.matches); }
	function modeIcon() { return mode === 'dark' ? B.icons.moon : (mode === 'light' ? B.icons.sun : B.icons.auto); }
	function modeLabel() { return mode === 'dark' ? T.modeDark : (mode === 'light' ? T.modeLight : T.modeAuto); }
	function paintModeButtons() {
		$$(modeBtn).forEach(function (b) {
			var sr = b.querySelector('.screen-reader-text');
			var svg = b.querySelector('svg');
			if (svg) svg.outerHTML = modeIcon();
			b.setAttribute('title', modeLabel());
			if (sr) sr.textContent = modeLabel();
		});
		['auto', 'light', 'dark'].forEach(function (m) {
			var o = d.getElementById('wp-admin-bar-flxa-mode-' + m);
			if (!o) return;
			o.classList.toggle('is-on', m === mode);
			var a = o.querySelector('.ab-item');
			if (a) { a.setAttribute('role', 'menuitemradio'); a.setAttribute('aria-checked', m === mode ? 'true' : 'false'); }
		});
	}
	function applyMode(m) {
		mode = m;
		if (window.FLXA_APPLY_MODE) window.FLXA_APPLY_MODE(m);
		else html.classList.toggle('flxa-dark', effDark());
		d.body.classList.remove('flxa-mode-auto', 'flxa-mode-light', 'flxa-mode-dark');
		d.body.classList.add('flxa-mode-' + m);
		paintModeButtons();
	}
	function setMode(m) {
		applyMode(m);
		toast(modeLabel());
		// Diğer sekmeler ve geri tuşuyla dönülen (bfcache) sayfa da aynı temaya geçsin.
		try { localStorage.setItem('flxa-mode-sync', JSON.stringify({ m: m, t: Date.now() })); } catch (e) {}
		post('flxa_mode', { mode: m }).then(function (r) { if (!r.ok) toast(T.error); }, function () { toast(T.error); });
	}
	function syncMode() {
		try {
			var s = JSON.parse(localStorage.getItem('flxa-mode-sync') || 'null');
			if (s && s.m && s.m !== mode && /^(auto|light|dark)$/.test(s.m)) applyMode(s.m);
		} catch (e) {}
	}
	window.addEventListener('storage', function (e) { if (e.key === 'flxa-mode-sync') syncMode(); });
	window.addEventListener('pageshow', function (e) { if (e.persisted) syncMode(); });
	paintModeButtons();
	d.addEventListener('click', function (e) {
		var opt = e.target.closest('#wp-admin-bar-flxa-mode-auto, #wp-admin-bar-flxa-mode-light, #wp-admin-bar-flxa-mode-dark');
		if (opt) {
			e.preventDefault();
			setMode(opt.id.replace('wp-admin-bar-flxa-mode-', ''));
			var pop = d.getElementById('wp-admin-bar-flxa-mode');
			if (pop) pop.classList.remove('hover');
			if (d.activeElement && d.activeElement.blur) d.activeElement.blur();
			return;
		}
		var t = e.target.closest(modeBtn);
		if (!t) return;
		e.preventDefault();
		var want = t.getAttribute('data-flxa-mode');
		if (want && /^(auto|light|dark)$/.test(want)) { setMode(want); return; }
		// Dokunmatik ekranda WordPress ilk dokunuşta alt menüyü açar; seçim oradan yapılır.
		if (t.closest('#wpadminbar') && 'ontouchstart' in window) return;
		setMode(effDark() ? 'light' : 'dark');
	});

	/* ───────── Mobil yan panel ───────── */
	/* WordPress'in kendi düğmesi uygulama ekranlarında ve iOS dokunuşlarında güvenilmez: aç / kapat tamamen bizde. */
	var dWrap = d.getElementById('wpwrap');
	function drawerOpen() { return !!dWrap && dWrap.classList.contains('wp-responsive-open'); }
	/* Telefon yatay: dar menü sağda (bkz. admin.css "Telefon yatay"); açılır kartlar ve ipuçları sola açılır. */
	function railRight() { var aw = d.getElementById('adminmenuwrap'); return !!aw && aw.getBoundingClientRect().left > window.innerWidth / 2; }
	function paintDrawer(on) {
		if (!dWrap) return;
		dWrap.classList.toggle('wp-responsive-open', on);
		html.classList.toggle('flxa-drawer-on', on);
		$$('#wp-admin-bar-menu-toggle .ab-item, [data-flxa-drawer]').forEach(function (tg) {
			tg.setAttribute('aria-expanded', on ? 'true' : 'false');
			tg.setAttribute('aria-controls', 'adminmenu');
		});
		var mw = d.getElementById('adminmenuwrap');
		if (mw) mw.style.transform = '';
		if (on) queueMenu();
	}
	function focusScreen() {
		var screen = $('.flx-screen:not(.is-incoming)');
		if (!screen) return;
		if (!screen.hasAttribute('tabindex')) screen.tabIndex = -1;
		screen.focus({ preventScroll: true });
	}
	function setDrawer(on, selected) {
		if (sidebarHost && sidebarHost.controls) {
			sidebarHost.afterClose = selected ? focusScreen : null;
			sidebarHost.controls.setOpenMobile(on);
		} else {
			paintDrawer(on);
			if (selected) focusScreen();
		}
	}
	function toggleDrawer() { setDrawer(!drawerOpen()); }
	window.addEventListener('click', function (e) {
		if (window.innerWidth > 782) return;
		var t = e.target.closest && e.target.closest('[data-flxa-drawer], #wp-admin-bar-menu-toggle');
		if (t) { e.preventDefault(); e.stopImmediatePropagation(); toggleDrawer(); return; }
		if (e.target.id === 'flxa-scrim') { e.preventDefault(); e.stopImmediatePropagation(); setDrawer(false); }
	}, true);
	d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawerOpen() && !(sidebarHost && sidebarHost.controls)) setDrawer(false); });
	/* Sola kaydırarak kapat */
	(function () {
		var mw = d.getElementById('adminmenuwrap');
		if (!mw) return;
		var x0 = 0, y0 = 0, dx = 0, on = false, lock = '';
		mw.addEventListener('touchstart', function (e) {
			if (!drawerOpen() || e.touches.length !== 1) return;
			on = true; lock = ''; dx = 0; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
		}, { passive: true });
		mw.addEventListener('touchmove', function (e) {
			if (!on) return;
			var ex = e.touches[0].clientX - x0, ey = e.touches[0].clientY - y0;
			if (!lock) { if (Math.abs(ex) < 8 && Math.abs(ey) < 8) return; lock = Math.abs(ex) > Math.abs(ey) ? 'x' : 'y'; }
			if (lock !== 'x') return;
			dx = Math.min(0, ex);
			mw.style.transition = 'none';
			mw.style.transform = 'translateX(' + dx + 'px)';
		}, { passive: true });
		mw.addEventListener('touchend', function () {
			if (!on) return;
			on = false;
			mw.style.transition = '';
			if (lock === 'x' && dx < -70) setDrawer(false);
			else mw.style.transform = '';
		});
	})();

	/* ───────── Alt menü akordeonu (geniş menü) ───────── */
	/* Açık sayfanın alt menüsü de kapatılabilir; kapalı bırakılanlar hatırlanır (flxa-subshut). */
	var subShut = store('flxa-subshut') || {};
	$$('#adminmenu > li.wp-has-submenu').forEach(function (li) {
		var cur = li.classList.contains('wp-has-current-submenu');
		var sub = li.querySelector('.wp-submenu');
		if (!sub || sub.querySelectorAll('li:not(.wp-submenu-head)').length < 2) return;
		var b = el('button', { type: 'button', 'class': 'flxa-subtoggle', 'aria-expanded': cur && !subShut[li.id] ? 'true' : 'false', 'aria-label': T.subToggle, html: B.icons.chevron });
		b.addEventListener('click', function (e) {
			e.preventDefault();
			e.stopPropagation();
			var open;
			if (li.classList.contains('wp-has-current-submenu')) {
				open = !li.classList.toggle('flxa-sub-shut');
				if (open) delete subShut[li.id]; else subShut[li.id] = 1;
				store('flxa-subshut', subShut);
			} else {
				open = li.classList.toggle('flxa-open');
			}
			b.setAttribute('aria-expanded', open ? 'true' : 'false');
		});
		li.classList.add('flxa-has-toggle');
		li.appendChild(b);
	});

	/* ───────── Mobil: menü öğesinin adına dokununca sayfaya git ─────────
	   WordPress telefonda alt menüsü olan öğede ilk dokunuşu yutup alt menüyü açar; alt menüyü burada yalnız
	   sağdaki ok (.flxa-subtoggle) açar, öğenin kendisi doğrudan sayfaya gider. */
	d.addEventListener('flx-screens:navigate', function (event) {
		routeMenu();
		var page = event.detail && event.detail.page;
		if (!page) return;
		var top = $('#adminmenu > li.wp-has-current-submenu, #adminmenu > li.current');
		var parent = slugOf(top);
		$$('#flxa-bottom a.flxa-tab').forEach(function (a) {
			var slug = new URL(a.href).searchParams.get('page');
			var active = !!slug && (slug === page || slug === parent);
			a.classList.toggle('is-current', active);
			if (active) a.setAttribute('aria-current', 'page');
			else a.removeAttribute('aria-current');
		});
		// App mode: Chat, Tasks, Studio… next to the menu, which turns into a rail.
		var app = !!(event.detail.route && event.detail.route.flxaApp), pref = B.appRail, classes = d.body.classList;
		if (!pref || app === classes.contains('flxa-appmode')) return;
		// An app opened directly starts with the PHP preferences. Subsequent visits
		// remember any panel fold changes without writing them back as app preferences.
		if (app) {
			pref.folded = classes.contains('folded');
			pref.auto = classes.contains('auto-fold');
		}
		classes.toggle('flxa-appmode', app);
		classes.toggle('folded', app ? !html.classList.contains('flxa-app-open') : pref.folded);
		classes.toggle('auto-fold', !app && pref.auto);
		window.dispatchEvent(new Event('resize'));
	});
	var amenu = d.getElementById('adminmenu');
	if (amenu) {
		amenu.addEventListener('click', function (e) {
			if (window.innerWidth > 782 || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
			var a = e.target.closest && e.target.closest('li.menu-top > a.menu-top, .wp-submenu a[href]');
			if (!a || !a.href || e.altKey || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
			// Aynı adrese geçişte gezgin yeni bir olay yayınlamaz.
			if (!a.matches('li.wp-has-submenu > a.menu-top')) {
				if (drawerOpen() && (a.href === location.href || a.matches('li.current > a, a[aria-current="page"]'))) setDrawer(false, true);
				return;
			}
			// WordPress'in mobil alt menü işleyicisini atlayınca olay document'taki gezgine de ulaşmıyor.
			if (window.FlxScreens && typeof window.FlxScreens.go === 'function' && window.FlxScreens.go(a.href)) {
				e.preventDefault();
				e.stopPropagation();
				if (drawerOpen()) setDrawer(false, true);
				return;
			}
			e.stopPropagation(); // WordPress'in "önce alt menüyü aç" işleyicisi çalışmasın
			if (window.FLXA_PROGRESS) window.FLXA_PROGRESS.start();
		}, true);
	}

	/* ───────── Geniş tablolar: sayfa değil yalnız tablo yatay kayar ─────────
	   İçeriğe sığmayan tablo .flxa-tscroll kutusuna alınır (WordPress'in kendi liste tabloları telefonda zaten
	   kart görünümüne geçer, onlara dokunulmaz). Sonradan çizilen tablolar için hafif bir gözlemci var. */
	(function () {
		var root = d.getElementById('wpbody-content');
		if (!root || (!B.appRail && d.body.classList.contains('flxa-appmode'))) return;
		var t = 0;
		function scan() {
			t = 0;
			if (d.body.classList.contains('flxa-appmode')) return;
			$$('table', root).forEach(function (tb) {
				if (tb.closest('.flxa-tscroll, .wp-list-table, .form-table, .mce-container, .CodeMirror, [contenteditable]') || tb.classList.contains('wp-list-table') || tb.classList.contains('form-table')) return;
				var p = tb.parentElement;
				if (!p || tb.offsetParent === null) return;
				var ps = getComputedStyle(p);
				if (/(auto|scroll)/.test(ps.overflowX)) return; // zaten kendi kutusunda kayıyor
				if (tb.scrollWidth <= p.clientWidth + 2) return;
				var w = el('div', { 'class': 'flxa-tscroll' });
				p.insertBefore(w, tb);
				w.appendChild(tb);
			});
		}
		function later() { if (!t) t = setTimeout(scan, 250); }
		scan();
		window.addEventListener('resize', later);
		if (window.MutationObserver) new MutationObserver(later).observe(root, { childList: true, subtree: true });
	})();

	/* ───────── Canlı rozetler (Heartbeat) ───────── */
	var counts = B.counts || {};
	function paintCounts() {
		$$('[data-flxa-count]').forEach(function (b) {
			var n = +counts[b.getAttribute('data-flxa-count')] || 0;
			b.textContent = n > 99 ? '99+' : String(n);
			b.hidden = !n;
		});
		$$('[data-flxa-count-text]').forEach(function (b) {
			var k = b.getAttribute('data-flxa-count-text');
			if (k in counts) b.textContent = (+counts[k] || 0).toLocaleString(html.lang || undefined);
		});
		/* Menüdeki WhatsApp / Görev rozetleri. */
		[['toplevel_page_flx-chat', 'whatsapp'], ['toplevel_page_flx-tasks', 'tasks']].forEach(function (p) {
			var li = d.getElementById(p[0]);
			if (!li || !(p[1] in counts)) return;
			var name = li.querySelector('.wp-menu-name');
			var badge = name && name.querySelector('.awaiting-mod');
			var n = +counts[p[1]] || 0;
			if (!n && badge) badge.remove();
			if (n && name) {
				if (!badge) { badge = el('span', { 'class': 'awaiting-mod' }, [el('span', { 'class': 'pending-count' })]); name.appendChild(d.createTextNode(' ')); name.appendChild(badge); }
				badge.className = 'awaiting-mod count-' + n;
				badge.firstChild.textContent = String(n);
			}
		});
		var total = (+counts.whatsapp || 0) + (+counts.tasks || 0);
		if ('setAppBadge' in navigator) {
			try { if (total) navigator.setAppBadge(total); else navigator.clearAppBadge(); } catch (e) { /* desteklenmiyor */ }
		}
	}
	if (window.jQuery) {
		jQuery(d).on('heartbeat-send.flxa', function (e, data) { data.flxa = 1; });
		jQuery(d).on('heartbeat-tick.flxa', function (e, data) {
			if (data && data.flxa && data.flxa.counts) { counts = data.flxa.counts; paintCounts(); }
		});
	}
	paintCounts();

	/* ───────── Başlangıç: modülleri düzenle ───────── */
	d.addEventListener('click', function (e) {
		var b = e.target.closest('[data-flxa-edit]');
		if (!b) return;
		var on = d.body.classList.toggle('flxa-editing');
		b.setAttribute('aria-expanded', on ? 'true' : 'false');
		var link = $('#show-settings-link');
		var open = link && link.getAttribute('aria-expanded') === 'true';
		if (link && open !== on) link.click();
	});

	/* ───────── Komut paleti ───────── */
	var pal, palInput, palList, palItems = [], palSel = 0, palTimer, palReq = 0;
	function indexMenu() {
		var out = [];
		$$('#adminmenu > li.menu-top').forEach(function (li) {
			var top = li.querySelector('a.menu-top');
			if (!top) return;
			var name = (li.querySelector('.wp-menu-name') || top).childNodes[0];
			var label = (name && name.textContent || top.textContent).trim();
			var lic = (li.className.match(/\byta-lic-([a-z0-9-]+)/) || [])[1];
			out.push({ g: T.pages, label: label, url: top.href, icon: lic ? '<span class="flxa-lic-' + lic + '"><span class="wp-menu-image flxa-pal-mi"></span></span>' : B.icons.grid });
			$$('.wp-submenu a', li).forEach(function (a) {
				var t = (a.childNodes[0] && a.childNodes[0].textContent || a.textContent).trim();
				if (t && t !== label) out.push({ g: T.pages, label: t, hint: label, url: a.href, icon: B.icons.chevron });
			});
		});
		return out;
	}
	function baseItems() {
		var out = [];
		(B.apps || []).forEach(function (a) { out.push({ g: T.apps, label: a.label, url: a.url, icon: a.icon }); });
		if (B.newPost) out.push({ g: T.actions, label: T.newPost, url: B.newPost, icon: B.icons.plus });
		if (B.newPage) out.push({ g: T.actions, label: T.newPage, url: B.newPage, icon: B.icons.plus });
		if (B.task) out.push({ g: T.actions, label: T.newTask, run: function () { taskModal(); }, icon: B.icons.check });
		out.push({ g: T.actions, label: T.modeAuto, run: function () { setMode('auto'); }, icon: B.icons.auto });
		out.push({ g: T.actions, label: T.modeLight, run: function () { setMode('light'); }, icon: B.icons.sun });
		out.push({ g: T.actions, label: T.modeDark, run: function () { setMode('dark'); }, icon: B.icons.moon });
		return out.concat(indexMenu());
	}
	function norm(s) { return (s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i'); }
	function renderPal(remote) {
		var q = norm(palInput.value.trim());
		var all = baseItems();
		var list = q ? all.filter(function (i) { return norm(i.label + ' ' + (i.hint || '')).indexOf(q) !== -1; }) : all.filter(function (i) { return i.g !== T.pages || !i.hint; });
		list = list.slice(0, 40).concat(remote || []);
		palItems = list;
		palSel = Math.min(palSel, Math.max(0, list.length - 1));
		palList.innerHTML = '';
		if (!list.length) { palList.appendChild(el('li', { 'class': 'flxa-pal-empty', text: T.noResults })); return; }
		var lastG = '';
		list.forEach(function (it, i) {
			if (it.g !== lastG) { palList.appendChild(el('li', { 'class': 'flxa-pal-h', role: 'presentation', text: it.g })); lastG = it.g; }
			var li = el('li', { 'class': 'flxa-pal-item', role: 'option', id: 'flxa-pal-' + i, 'aria-selected': i === palSel ? 'true' : 'false', html: it.icon || '' });
			li.appendChild(el('span', { text: it.label }));
			if (it.hint) li.appendChild(el('small', { text: it.hint }));
			li.addEventListener('mousemove', function () { if (palSel !== i) { palSel = i; mark(); } });
			li.addEventListener('click', function () { go(i); });
			palList.appendChild(li);
		});
		palInput.setAttribute('aria-activedescendant', 'flxa-pal-' + palSel);
	}
	function mark() {
		$$('.flxa-pal-item', palList).forEach(function (n) { n.setAttribute('aria-selected', n.id === 'flxa-pal-' + palSel ? 'true' : 'false'); });
		var cur = d.getElementById('flxa-pal-' + palSel);
		if (cur) { cur.scrollIntoView({ block: 'nearest' }); palInput.setAttribute('aria-activedescendant', cur.id); }
	}
	function go(i) {
		var it = palItems[i];
		if (!it) return;
		closePal();
		if (it.run) it.run();
		else if (it.url && !(window.FlxScreens && window.FlxScreens.go(it.url))) location.href = it.url;
	}
	function searchContent() {
		var q = palInput.value.trim();
		clearTimeout(palTimer);
		if (!B.canSearch || q.length < 3) { renderPal(); return; }
		renderPal();
		palTimer = setTimeout(function () {
			var id = ++palReq;
			fetch(B.rest + 'wp/v2/search?per_page=6&search=' + encodeURIComponent(q), { headers: { 'X-WP-Nonce': B.rnonce }, credentials: 'same-origin' })
				.then(function (r) { return r.ok ? r.json() : []; })
				.then(function (rows) {
					if (id !== palReq || !pal || pal.hidden) return;
					renderPal((rows || []).map(function (r) {
						var edit = B.ajax.replace('admin-ajax.php', 'post.php?action=edit&post=' + r.id);
						return { g: T.content, label: r.title || ('#' + r.id), hint: r.subtype, url: r.type === 'post' ? edit : r.url, icon: B.icons.file };
					}));
				}).catch(function () {});
		}, 250);
	}
	function buildPal() {
		pal = el('div', { 'class': 'flxa-pal', hidden: '', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.search });
		var box = el('div', { 'class': 'flxa-pal-box' });
		palInput = el('input', { type: 'search', placeholder: T.search, 'aria-label': T.search, role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'flxa-pal-list', autocomplete: 'off', spellcheck: 'false' });
		palList = el('ul', { 'class': 'flxa-pal-list', id: 'flxa-pal-list', role: 'listbox' });
		box.appendChild(el('div', { 'class': 'flxa-pal-in', html: B.icons.search }, [palInput, el('button', { type: 'button', 'class': 'flxa-pal-x', 'aria-label': T.close, title: T.close, html: B.icons.x, onclick: function () { closePal(); } })]));
		box.appendChild(palList);
		box.appendChild(el('div', { 'class': 'flxa-pal-foot', text: T.hint }));
		pal.appendChild(box);
		pal.addEventListener('click', function (e) { if (e.target === pal) closePal(); });
		var palDeb = 0;
		palInput.addEventListener('input', function () {
			clearTimeout(palDeb);
			palDeb = setTimeout(function () { palDeb = 0; palSel = 0; searchContent(); }, 180);
		});
		palInput.addEventListener('keydown', function (e) {
			if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); mark(); }
			else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); mark(); }
			else if (e.key === 'Enter') { e.preventDefault(); if (palDeb) { clearTimeout(palDeb); palDeb = 0; palSel = 0; renderPal(); } go(palSel); }
			else if (e.key === 'Escape') { e.preventDefault(); closePal(); }
		});
		d.body.appendChild(pal);
	}
	var lastFocus;
	function openPal(e) {
		if (e) e.preventDefault();
		if (!B.palette) return;
		if (drawerOpen() && sidebarHost.controls) setDrawer(false);
		if (!pal) buildPal();
		lastFocus = d.activeElement;
		pal.hidden = false;
		palInput.value = '';
		palSel = 0;
		renderPal();
		setTimeout(function () { palInput.focus(); }, 10);
	}
	function closePal() {
		if (!pal) return;
		pal.hidden = true;
		if (lastFocus && lastFocus.focus) lastFocus.focus();
	}
	d.addEventListener('click', function (e) {
		if (e.target.closest('[data-flxa-palette], #wp-admin-bar-flxa-search > .ab-item')) openPal(e);
	});
	d.addEventListener('keydown', function (e) {
		if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K')) {
			if (pal && !pal.hidden) closePal(); else openPal(e);
		}
	});

	/* ───────── Bildirim merkezi: sayfa uyarıları sağ üstteki zilde (includes/notices.php) ───────── */
	(function () {
		var pop = $('#flxa-ntc');
		var list = $('#flxa-ntc-list');
		var btn = $('#wp-admin-bar-flxa-notices > .ab-item');
		if (!pop || !list || !btn) return;
		var N = B.ntc || {};
		var NT = N.i18n || {};
		var muted = N.muted || {};
		var badge = btn.querySelector('.flxa-ntc-badge');
		var set = $('[data-flxa-ntc-settings]', pop);
		var pageBox = $('#flxa-ntc-page');
		var KEY = 'flxa-ntc-seen';
		var showMuted = false;
		btn.setAttribute('aria-haspopup', 'dialog');
		btn.setAttribute('aria-expanded', 'false');
		btn.setAttribute('aria-controls', 'flxa-ntc');

		function fmt(tpl, v) { return String(tpl || '').replace('%s', v).replace('%d', v); }
		function text(n) {
			var c = n.cloneNode(true);
			$$('.notice-dismiss, .flxa-ntc-mute, .flxa-ntc-x, .flxa-ntc-from, .screen-reader-text, script, style', c).forEach(function (x) { x.remove(); });
			return (c.textContent || '').replace(/\s+/g, ' ').trim();
		}
		function hash(s) {
			var h = 5381;
			for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
			return (h >>> 0).toString(36);
		}
		var GONE = 'flxa-ntc-gone';
		function gone() {
			try { return JSON.parse(localStorage.getItem(GONE) || '[]') || []; } catch (e) { return []; }
		}
		function isMuted(n) { var s = n.getAttribute('data-flxa-src'); return !!s && Object.prototype.hasOwnProperty.call(muted, s); }
		function all() {
			return $$('.flxa-ntc', list).filter(function (n) {
				return n.parentNode === list && n.style.display !== 'none' && !n.classList.contains('is-gone') && text(n).length > 0;
			});
		}
		function items() { return all().filter(function (n) { return !isMuted(n); }); }
		function isErr(n) { return n.matches('.notice-error, div.error'); }
		function seen() {
			try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; }
		}

		// Eklenti bazlı gizleme: her uyarının altında "X bildirimlerini gizle"; gizlenenler altta "Gizlenenleri göster" ile.
		var foots = [];
		function makeFoot() {
			var cnt = el('span', { 'class': 'flxa-ntc-hidden-n' });
			var tg = el('button', { type: 'button', 'class': 'flxa-ntc-act flxa-ntc-toggle' });
			tg.addEventListener('click', function () { showMuted = !showMuted; paint(); });
			var f = el('div', { 'class': 'flxa-ntc-foot', hidden: 'hidden' }, [cnt, tg]);
			foots.push({ el: f, cnt: cnt, tg: tg });
			return f;
		}
		// Her bildirimde üzerine gelince çıkan X: o bildirimi kapatır (aynı metin bir daha gelmez). Eklentinin
		// kendi "kapat" düğmesi varsa o da tetiklenir, eklenti kapatıldığını kendi tarafında da kaydetsin.
		function drop(n) { if (n.parentNode) n.parentNode.removeChild(n); }
		function closeBtn(n) {
			if (n.querySelector(':scope > .flxa-ntc-x')) return;
			var x = el('button', { type: 'button', 'class': 'flxa-ntc-x', 'aria-label': NT.dismiss || T.close || '', title: NT.dismiss || T.close || '', html: B.icons.x || '×' });
			x.addEventListener('click', function (e) {
				e.preventDefault();
				e.stopPropagation();
				var h = hash(text(n));
				var g = gone().filter(function (v) { return v !== h; });
				try { localStorage.setItem(GONE, JSON.stringify([h].concat(g).slice(0, 300))); } catch (er) { /* private mode */ }
				var own = n.querySelector('.notice-dismiss');
				if (own) own.click();
				// Saklanan (başka sayfadan / flx_notify) bildirim kayıttan da silinir.
				var id = n.getAttribute('data-flxa-id');
				if (id && known[id]) post('flxa_ntc_dismiss', { id: id }).catch(function () { /* yine de kapandı */ });
				n.classList.add('is-gone');
				setTimeout(function () { drop(n); }, 250);
				paint();
			});
			n.insertBefore(x, n.firstChild);
		}
		function decorate(n) {
			if (gone().indexOf(hash(text(n))) >= 0) { drop(n); return; }
			closeBtn(n);
			if (n.hasAttribute('data-flxa-src')) muteBtn(n);
		}
		function muteBtn(n) {
			if (n.querySelector(':scope > .flxa-ntc-mute')) return;
			var b = el('button', { type: 'button', 'class': 'flxa-ntc-mute' });
			b.addEventListener('click', function (e) {
				e.preventDefault();
				e.stopPropagation();
				setMuted(n.getAttribute('data-flxa-src'), n.getAttribute('data-flxa-src-name') || '', !isMuted(n));
			});
			n.appendChild(b);
		}
		function setMuted(src, name, on) {
			var was = Object.prototype.hasOwnProperty.call(muted, src);
			if (on) muted[src] = name; else delete muted[src];
			paint();
			post('flxa_ntc_mute', { src: src, name: name, on: on ? '1' : '' }).then(function (r) {
				if (!r.ok) throw new Error(r.status);
				if (on) toast(fmt(NT.muted, name));
			}).catch(function () {
				if (was) muted[src] = name; else delete muted[src];
				paint();
				toast(T.error);
			});
		}

		function paint() {
			var every = all();
			var vis = every.filter(function (n) { return !isMuted(n); });
			var hid = every.length - vis.length;
			if (!hid) showMuted = false;
			every.forEach(function (n) {
				var m = isMuted(n);
				n.classList.toggle('is-muted', m);
				n.hidden = m && !showMuted;
				var mb = n.querySelector(':scope > .flxa-ntc-mute');
				if (mb) mb.textContent = fmt(m ? NT.unmute : NT.mute, n.getAttribute('data-flxa-src-name') || '');
			});
			var s = seen();
			var fresh = vis.filter(function (n) { return s.indexOf(hash(text(n))) < 0; });
			var empty = !vis.length && !(showMuted && hid);
			pop.classList.toggle('is-empty', empty);
			if (pageBox) pageBox.classList.toggle('is-empty', empty);
			foots.forEach(function (f) {
				f.el.hidden = !hid;
				f.cnt.textContent = fmt(NT.hiddenN, hid);
				f.tg.textContent = showMuted ? NT.hideHidden : NT.showHidden;
			});
			if (badge) {
				badge.textContent = fresh.length > 9 ? '9+' : String(fresh.length);
				badge.hidden = !fresh.length;
				badge.classList.toggle('is-err', fresh.some(isErr));
			}
			btn.classList.toggle('has-err', vis.some(isErr));
		}
		function markSeen() {
			var h = items().map(function (n) { return hash(text(n)); });
			var keep = seen().filter(function (x) { return h.indexOf(x) < 0; });
			try { localStorage.setItem(KEY, JSON.stringify(h.concat(keep).slice(0, 200))); } catch (e) { /* private mode */ }
			paint();
		}
		// Yeni bildirim zilin altında kısa süre görünür (7 sn, üzerine gelince durur), sonra kendiliğinden gider.
		// Her bildirim bir kez gösterilir (flxa-ntc-peeked); rozet okunana kadar sayıyı tutar.
		var PEEK = 'flxa-ntc-peeked';
		// Okunur metin: blok öğeler arasında boşluk (ör. "WhatsApp hat sorunu Ana hat: …").
		function readable(n) {
			var c = n.cloneNode(true);
			$$('.notice-dismiss, .flxa-ntc-mute, .flxa-ntc-x, .flxa-ntc-from, .screen-reader-text, script, style', c).forEach(function (x) { x.remove(); });
			$$('p, li, div, br, h1, h2, h3, h4, ul, ol', c).forEach(function (x) { x.appendChild(d.createTextNode(' ')); });
			return (c.textContent || '').replace(/\s+/g, ' ').trim();
		}
		function peek() {
			if (pageBox) return;
			var done;
			try { done = JSON.parse(localStorage.getItem(PEEK) || '[]') || []; } catch (e) { done = []; }
			var s = seen();
			var fresh = items().filter(function (n) {
				var h = hash(text(n));
				return s.indexOf(h) < 0 && done.indexOf(h) < 0 && !n.matches('.notice-success, div.updated');
			});
			if (!fresh.length) return;
			var hs = fresh.map(function (n) { return hash(text(n)); });
			try { localStorage.setItem(PEEK, JSON.stringify(hs.concat(done).slice(0, 300))); } catch (e) { /* private mode */ }
			var box = el('div', { 'class': 'flxa-ntc-peek', role: 'status', 'aria-live': 'polite' });
			var timer = null;
			var left = 7000;
			var start = 0;
			function bye() {
				clearTimeout(timer);
				box.classList.add('is-out');
				setTimeout(function () { drop(box); }, 250);
			}
			function run() { start = Date.now(); box.classList.remove('is-paused'); timer = setTimeout(bye, left); }
			function pause() { clearTimeout(timer); left = Math.max(1500, left - (Date.now() - start)); box.classList.add('is-paused'); }
			fresh.slice(0, 3).forEach(function (n) {
				var t = typeOf(n);
				var c = el('button', { type: 'button', 'class': 'flxa-ntc-peek-card is-' + t });
				var nm = n.getAttribute('data-flxa-src-name');
				if (nm) c.appendChild(el('span', { 'class': 'flxa-ntc-peek-src', text: nm }));
				c.appendChild(el('span', { 'class': 'flxa-ntc-peek-text', text: readable(n).slice(0, 220) }));
				c.addEventListener('click', function () { bye(); open(); n.scrollIntoView({ block: 'nearest' }); });
				box.appendChild(c);
			});
			if (fresh.length > 3) box.appendChild(el('button', { type: 'button', 'class': 'flxa-ntc-peek-more', text: fmt(NT.moreN, fresh.length - 3), onclick: function () { bye(); open(); } }));
			var x = el('button', { type: 'button', 'class': 'flxa-ntc-peek-x', 'aria-label': T.close || '', html: B.icons.x || '×', onclick: bye });
			box.insertBefore(x, box.firstChild);
			box.insertBefore(el('strong', { 'class': 'flxa-ntc-peek-t', text: fresh.length > 1 ? fmt(NT.newN, fresh.length) : NT.new1 }), box.firstChild);
			box.appendChild(el('span', { 'class': 'flxa-ntc-peek-bar', style: 'animation-duration:' + left + 'ms' }));
			box.addEventListener('mouseenter', pause);
			box.addEventListener('mouseleave', run);
			box.addEventListener('focusin', pause);
			d.body.appendChild(box);
			btn.addEventListener('click', bye, { once: true });
			run();
		}
		function settingsAvail() {
			return typeof window.flxappNotifySettings === 'function' || !!N.settings;
		}
		var last = null;
		function open() {
			last = d.activeElement;
			if (set) set.hidden = !settingsAvail();
			pop.hidden = false;
			btn.setAttribute('aria-expanded', 'true');
			markSeen();
			var f = $('.flxa-ntc-act', pop);
			if (f) f.focus({ preventScroll: true });
		}
		function close(back) {
			if (pop.hidden) return;
			pop.hidden = true;
			btn.setAttribute('aria-expanded', 'false');
			if (back && last && last.focus) last.focus();
		}

		// Kalıcı bildirimler: başka sayfada görülen uyarılar ve flx_notify bildirimleri (includes/notices.php).
		var ST = N.store || null;
		var known = {};
		function typeOf(n) {
			if (isErr(n)) return 'error';
			if (n.matches('.notice-warning, .update-nag')) return 'warning';
			if (n.matches('.notice-success, div.updated')) return 'success';
			return 'info';
		}
		function nid(n) { return hash((n.getAttribute('data-flxa-src') || '') + '|' + text(n)); }
		function stored(it) {
			var n = el('div', { 'class': 'notice notice-' + it.type + ' inline flxa-ntc is-stored' });
			n.innerHTML = it.html; // Sunucuda wp_kses_post'tan geçmiş içerik.
			n.setAttribute('data-flxa-id', it.id);
			if (it.src) {
				n.setAttribute('data-flxa-src', it.src);
				n.setAttribute('data-flxa-src-name', it.name || it.src);
			}
			var from = el('p', { 'class': 'flxa-ntc-from' });
			var lbl = it.app ? (it.name || '') : (it.page ? fmt(NT.seenOn, it.page) : NT.otherPage);
			if (lbl) from.appendChild(el('span', { text: lbl }));
			var u = null;
			try { u = it.url ? new URL(String(it.url), location.href) : null; } catch (e) { u = null; }
			if (u && u.origin === location.origin) from.appendChild(el('a', { href: u.href, text: NT.goPage }));
			if (from.childNodes.length) n.appendChild(from);
			return n;
		}
		if (ST && ST.items) {
			var here = ST.here || {};
			var live = {};
			var send = [];
			$$('.flxa-ntc', list).forEach(function (n) {
				var t = typeOf(n);
				if (t === 'success' || !text(n)) return;
				var id = nid(n);
				n.setAttribute('data-flxa-id', id);
				if (live[id]) return;
				live[id] = 1;
				var c = n.cloneNode(true);
				$$('.notice-dismiss, .flxa-ntc-mute, .flxa-ntc-x, script, style', c).forEach(function (x) { x.remove(); });
				send.push({ id: id, src: n.getAttribute('data-flxa-src') || '', name: n.getAttribute('data-flxa-src-name') || '', type: t, html: c.innerHTML });
			});
			var mine = {};
			var stale = false;
			var day = Date.now() / 1000 - 86400;
			ST.items.forEach(function (it) {
				known[it.id] = 1;
				if (it.app) { list.appendChild(stored(it)); return; }
				var onHere = (it.on || []).indexOf(here.k) >= 0;
				if (onHere) {
					mine[it.id] = 1;
					if (live[it.id] && it.last < day) stale = true;
				}
				// Bu sayfada artık basılmayan uyarı gösterilmez (eşitleme kayıttan da düşürür).
				if (!live[it.id] && !onHere) list.appendChild(stored(it));
			});
			var diff = stale || Object.keys(live).some(function (k) { return !mine[k]; }) || Object.keys(mine).some(function (k) { return !live[k]; });
			if (here.k && diff) {
				post('flxa_ntc_sync', { k: here.k, u: here.u || '', t: here.t || '', items: JSON.stringify(send) }).then(function (r) {
					if (r.ok) send.forEach(function (x) { known[x.id] = 1; });
				}).catch(function () { /* sonraki sayfada yeniden denenir */ });
			}
		}

		$$('.flxa-ntc', list).forEach(decorate);
		// Bildirimler sayfasında liste sayfanın içinde durur; zil oraya kaydırır.
		if (pageBox) {
			pageBox.appendChild(list);
			pageBox.appendChild(el('p', { 'class': 'flxa-ntc-empty', text: pageBox.getAttribute('data-empty') || '' }));
			pageBox.appendChild(makeFoot());
		} else {
			pop.appendChild(makeFoot());
		}

		btn.addEventListener('click', function (e) {
			e.preventDefault();
			if (pageBox) { markSeen(); pageBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
			if (pop.hidden) open(); else close(true);
		});
		d.addEventListener('click', function (e) {
			if (pop.hidden || pop.contains(e.target) || btn.contains(e.target)) return;
			// Bir uyarının "kapat" düğmesi öğeyi DOM'dan silince hedef artık pop içinde değildir.
			if (!e.target.isConnected) return;
			close(false);
		});
		d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
		$('[data-flxa-ntc-close]', pop).addEventListener('click', function () { close(true); });
		if (set) {
			set.addEventListener('click', function () {
				close(false);
				if (typeof window.flxappNotifySettings === 'function') { window.flxappNotifySettings(); return; }
				// Adres PHP'den (flxa_notice_settings_url, esc_url_raw); yalnız bu sitenin adresi açılır.
				var u;
				try { u = new URL(String(N.settings), location.href); } catch (e) { return; }
				if (u.origin === location.origin) location.assign(u.href);
			});
		}
		// Kapatılan / sonradan eklenen uyarılar rozeti günceller.
		if (window.MutationObserver) {
			new MutationObserver(function (ms) {
				ms.forEach(function (m) {
					Array.prototype.forEach.call(m.addedNodes || [], function (n) {
						if (n.nodeType === 1 && n.parentNode === list && n.classList.contains('flxa-ntc')) decorate(n);
					});
				});
				paint();
			}).observe(list, { childList: true });
		}
		paint();
		peek();
		/* 3.1.2: a copy of a notice that is already in the bell (another plugin printed or moved it) leaves the page. */
		function copies() {
			var have = {};
			all().forEach(function (n) { have[text(n)] = 1; });
			$$('#wpbody-content .notice, #wpbody-content div.error, #wpbody-content div.updated, #wpbody-content .update-nag').forEach(function (n) {
				if (list.contains(n) || n.closest('.flxa-ntc') || n.querySelector('input:not([type=hidden]), select, textarea')) return;
				var t = text(n);
				if (t && have[t]) drop(n);
			});
		}
		copies();
		window.addEventListener('load', copies);
		d.addEventListener('flx-screens:navigate', function () { setTimeout(copies, 300); });
		// Başarı uyarısı ("Ayarlar kaydedildi") kaydedenin gözü önünde kalsın: kısa toast.
		var ok = items().filter(function (n) { return n.matches('.notice-success, div.updated') && seen().indexOf(hash(text(n))) < 0; })[0];
		if (ok && !pageBox) toast(text(ok).slice(0, 140));
	})();

	/* ───────── Bağlantı durumu ───────── */
	window.addEventListener('offline', function () { toast(T.offline); });
	window.addEventListener('online', function () { toast(T.online); });

	/* ───────── PWA ───────── */
	if (B.pwa && 'serviceWorker' in navigator && window.isSecureContext) {
		window.addEventListener('load', function () {
			navigator.serviceWorker.register(B.sw, { scope: B.scope, updateViaCache: 'all' }).catch(function () {});
		});
	}
	var deferred = null;
	var card = $('.flxa-install');
	var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
	var dismissed = false;
	try { dismissed = localStorage.getItem('flxa-install-closed') === '1'; } catch (e) { /* özel pencere */ }
	function showCard() { if (card && !standalone && !dismissed) card.hidden = false; }
	window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; showCard(); });
	window.addEventListener('appinstalled', function () { if (card) card.hidden = true; toast(T.installed); });
	if (B.pwa && card && /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone) {
		var hint = card.querySelector('[data-flxa-install-hint]');
		if (hint) hint.textContent = T.installIOS;
		var btn = card.querySelector('[data-flxa-install]');
		if (btn) btn.hidden = true;
		showCard();
	}
	d.addEventListener('click', function (e) {
		if (e.target.closest('[data-flxa-install]') && deferred) {
			deferred.prompt();
			deferred.userChoice.finally(function () { deferred = null; if (card) card.hidden = true; });
		}
		if (e.target.closest('[data-flxa-install-close]') && card) {
			card.hidden = true;
			try { localStorage.setItem('flxa-install-closed', '1'); } catch (er) { /* yok */ }
		}
	});
	if (standalone) {
		html.classList.add('flxa-standalone');
		// Sunucu kalıcı oturumu yalnız uygulama (PWA) girişlerinde verir; tarayıcıdaki oturumlar normal kalır.
		try { d.cookie = 'flxa_app=1; path=/; max-age=31536000; samesite=lax' + (location.protocol === 'https:' ? '; secure' : ''); } catch (e) {}
	}
	d.addEventListener('click', function (e) {
		var b = e.target.closest('[data-flxa-ann-dismiss]');
		if (!b) return;
		var card = b.closest('[data-flxa-ann]');
		if (!card) return;
		var fd = new FormData();
		fd.append('action', 'flxa_ann_dismiss');
		fd.append('nonce', B.nonce);
		fd.append('id', card.getAttribute('data-flxa-ann'));
		fetch(B.ajax, { method: 'POST', body: fd, credentials: 'same-origin' }).catch(function () {});
		card.remove();
	});
	/* ───────── v1.1 · yardımcılar ───────── */
	function store(k, v) {
		try {
			if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null');
			if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
		} catch (e) { /* özel pencere */ }
		return null;
	}
	var M = B.menu || { groups: {}, ids: {}, pins: [], away: [], home: {} };
	var menuEl = d.getElementById('adminmenu');
	var wide = window.matchMedia('(min-width: 783px)');
	function slugOf(li) { return li && li.id ? M.ids[li.id] : null; }
	function liOf(slug) {
		var id = Object.keys(M.ids).filter(function (k) { return M.ids[k] === slug; })[0];
		return id ? d.getElementById(id) : null;
	}
	function isFolded() { return d.body.classList.contains('folded') || (d.body.classList.contains('auto-fold') && wide.matches && window.innerWidth <= 960); }

	/* ───────── Daralt / genişlet ───────── */
	function toggleFold() {
		if (d.body.classList.contains('flxa-appmode')) {
			sideAnim();
			// WhatsApp / Görevler: panelin genel daraltma ayarına dokunmadan yalnız bu ekranlar için hatırlanır.
			var open = isFolded();
			d.body.classList.toggle('folded', !open);
			d.body.classList.remove('auto-fold');
			html.classList.toggle('flxa-app-open', open);
			try { localStorage.setItem('flxa-app-open', open ? '1' : '0'); } catch (x) {}
			window.dispatchEvent(new Event('resize'));
			return;
		}
		var b = d.getElementById('collapse-button');
		if (b) b.click(); else d.body.classList.toggle('folded');
		if (!window.MutationObserver) refreshSidebar();
	}
	// The wp-embed SidebarProvider attaches once. WordPress keeps the desktop preference,
	// and pages without a compatible bundle keep the original drawer and fold controls.
	var sidebarHost = B.sidebarHost = {
		isOpen: function () { return !isFolded(); },
		toggleFold: toggleFold, drawerOpen: drawerOpen, paintDrawer: paintDrawer,
		controls: null
	};
	d.addEventListener('click', function (e) {
		if (!e.target.closest('[data-flxa-fold]')) return;
		e.preventDefault();
		if (sidebarHost.controls) sidebarHost.controls.toggleSidebar();
		else toggleFold();
	});

	var lastFold;
	function paintFoldButton() {
		lastFold = isFolded();
		if (sidebarHost.controls) sidebarHost.controls.refresh();
		var button = $('[data-flxa-fold]');
		if (!button) return;
		var folded = lastFold;
		var label = folded ? T.expandMenu : T.foldMenu;
		button.setAttribute('aria-expanded', folded ? 'false' : 'true');
		if (label) { button.setAttribute('aria-label', label); button.setAttribute('title', label + ' ([)'); }
	}
	function refreshSidebar() {
		// Application screens remember their own width, including the automatic 783–960px rail.
		if (wide.matches && d.body.classList.contains('flxa-appmode') && html.classList.contains('flxa-app-open')) d.body.classList.remove('auto-fold');
		gflyHide();
		tipHide();
		if (lastFold !== isFolded()) queueMenu();
		paintFoldButton();
		paintGroups();
	}
	paintFoldButton();
	window.addEventListener('resize', refreshSidebar);
	// The screen navigator also changes body classes. Its menu-marked event
	// already refreshes the groups, so only remeasure here on width changes.
	if (window.MutationObserver) new MutationObserver(function () {
		if (lastFold !== isFolded()) refreshSidebar();
	}).observe(d.body, { attributes: true, attributeFilter: ['class'] });

	/* "[" tuşu: menüyü daralt / genişlet (yazı alanında değilken). */
	d.addEventListener('keydown', function (e) {
		if (e.key !== '[' || e.ctrlKey || e.metaKey || e.altKey || window.innerWidth <= 782) return;
		var t = e.target;
		if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest('[contenteditable], .block-editor, .editor-styles-wrapper')))) return;
		var b = $('[data-flxa-fold]');
		if (b) { e.preventDefault(); b.click(); }
	});

	/* ───────── Genişlik: kenarı sürükle ───────── */
	var wrap = d.getElementById('adminmenuwrap');
	if (wrap) {
		var rz = el('div', { 'class': 'flxa-resizer', role: 'separator', 'aria-orientation': 'vertical', title: T.resize, 'aria-label': T.resize });
		// Keep the handle out of the scroll container and the mobile Sheet.
		d.body.appendChild(rz);
		var rzMin = 200, rzMax = 420, rzSnap = rzMin - 24;
		var rzPointer = null, rzW = 0, rzRaf = 0, rzEls = [], rzApp = false, rzOffset = 0;
		function rzClamp(w) { return Math.max(rzMin, Math.min(rzMax, Math.round(w))); }
		function rzWidth() { return rzClamp(parseFloat(getComputedStyle(wrap).width)); }
		rz.tabIndex = 0;
		rz.setAttribute('aria-controls', 'adminmenuwrap');
		rz.setAttribute('aria-valuemin', rzMin);
		rz.setAttribute('aria-valuemax', rzMax);
		rz.setAttribute('aria-valuenow', rzWidth());
		rz.addEventListener('focus', function () { rz.setAttribute('aria-valuenow', rzWidth()); });
		function rzSave(w) {
			if (w) html.style.setProperty('--flxa-side-w', w + 'px');
			else html.style.removeProperty('--flxa-side-w');
			store('flxa-side-w', w);
			rz.setAttribute('aria-valuenow', w || rzWidth());
		}
		// Only touch the moving edges once per frame. Save the global preference on release.
		function rzApply() {
			rzRaf = 0;
			var px = rzW + 'px';
			wrap.style.width = px;
			rz.style.left = px;
			if (rzApp) d.body.style.setProperty('--flxa-app-w', px);
			for (var i = 0; i < rzEls.length; i++) rzEls[i].style.marginLeft = px;
			rz.setAttribute('aria-valuenow', rzW);
		}
		function rzEnd(e, cancel) {
			if (rzPointer !== e.pointerId) return;
			rzPointer = null;
			if (rzRaf) { cancelAnimationFrame(rzRaf); rzRaf = 0; }
			var w = e.clientX - rzOffset;
			var collapse = !cancel && w <= rzSnap;
			if (!collapse && !cancel) rzSave(rzClamp(w));
			wrap.style.width = '';
			rz.style.left = '';
			if (rzApp) d.body.style.removeProperty('--flxa-app-w');
			for (var i = 0; i < rzEls.length; i++) rzEls[i].style.marginLeft = '';
			html.classList.remove('flxa-resizing');
			if (rz.hasPointerCapture(e.pointerId)) rz.releasePointerCapture(e.pointerId);
			if (collapse && !isFolded()) toggleFold();
			if (cancel) rz.setAttribute('aria-valuenow', rzWidth());
		}
		rz.addEventListener('pointerdown', function (e) {
			if (isFolded() || e.button > 0 || !e.isPrimary || rzPointer !== null) return;
			e.preventDefault();
			rzPointer = e.pointerId;
			rzW = rzWidth();
			rzOffset = e.clientX - rzW;
			rzApp = d.body.classList.contains('flxa-appmode');
			rzEls = [d.getElementById('wpcontent'), d.getElementById('wpfooter')].filter(Boolean);
			rz.setPointerCapture(e.pointerId);
			html.classList.add('flxa-resizing');
		});
		rz.addEventListener('pointermove', function (e) {
			if (rzPointer !== e.pointerId) return;
			var w = e.clientX - rzOffset;
			if (w <= rzSnap) return rzEnd(e, false);
			rzW = rzClamp(w);
			if (!rzRaf) rzRaf = requestAnimationFrame(rzApply);
		});
		rz.addEventListener('pointerup', function (e) { rzEnd(e, false); });
		rz.addEventListener('pointercancel', function (e) { rzEnd(e, true); });
		rz.addEventListener('lostpointercapture', function (e) { rzEnd(e, true); });
		rz.addEventListener('dblclick', function () { rzSave(null); });
		rz.addEventListener('keydown', function (e) {
			if (rzPointer !== null || e.altKey || e.ctrlKey || e.metaKey) return;
			if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') rzSave(rzClamp(rzWidth() + (e.key === 'ArrowLeft' ? -10 : 10)));
			else if (e.key === 'Home' || e.key === 'End') rzSave(e.key === 'Home' ? rzMin : rzMax);
			else if (e.key === 'Enter') {
				toggleFold();
				var foldButton = $('[data-flxa-fold]');
				if (foldButton) foldButton.focus();
			} else return;
			e.preventDefault();
		});
	}

	/* ───────── Grup başlıkları: aç / kapat ───────── */
	var gc = store('flxa-gc') || {};
	var routedGroup = null, menuFrame = 0, revealMenu = false;
	var lastSub = $('#adminmenu > li.wp-has-current-submenu > .wp-submenu');
	var markedRow = null;
	function clearSubMotion(row) {
		row.classList.remove('flxa-sub-moving');
		row.style.removeProperty('--flxa-sub-shift');
	}
	if (menuEl) menuEl.addEventListener('animationend', function (e) {
		if (e.animationName === 'flxa-sub-slide') clearSubMotion(e.target);
	});
	function moveSubMarker(sub) {
		var row = sub && $(':scope > li.current', sub);
		if (row === markedRow) {
			if (row && wide.matches && isFolded()) clearSubMotion(row);
			return;
		}
		var previous = markedRow;
		markedRow = row;
		if (!previous) return;
		clearSubMotion(previous);
		if (!row || previous.parentElement !== sub || (wide.matches && isFolded()) ||
			!previous.offsetHeight || !row.offsetHeight || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		// Distances within this group remain valid if queueMenu scrolls it into view.
		var delta = previous.getBoundingClientRect().top - row.getBoundingClientRect().top;
		row.style.setProperty('--flxa-sub-shift', delta + 'px');
		row.classList.add('flxa-sub-moving');
	}
	function routeMenu() {
		if (drawerOpen() && !wide.matches) setDrawer(false, true);
		revealMenu = true;
		queueMenu();
	}
	// Menü işaretleme ve ekran geçişi aynı karede gerçekleşebilir.
	function queueMenu() {
		if (menuFrame) return;
		menuFrame = window.requestAnimationFrame(function () {
			menuFrame = 0;
			if (!wrap || !menuEl) return;
			var top = $(':scope > li.wp-has-current-submenu, :scope > li.current', menuEl);
			var sub = top && $('.wp-submenu', top);
			if (revealMenu) {
				revealMenu = false;
				gflyHide();
				// Yeni sayfayı gösterirken kayıtlı kapatma tercihlerini değiştirme.
				$$(':scope > li.flxa-has-toggle', menuEl).forEach(function (li) {
					li.classList.remove('flxa-sub-shut');
					var open = li === top || li.classList.contains('flxa-open');
					$('.flxa-subtoggle', li).setAttribute('aria-expanded', open ? 'true' : 'false');
				});
				if (lastSub && lastSub !== sub) syncOther(lastSub);
				if (sub) syncOther(sub);
				lastSub = sub;
				paintGroups(true);
			}
			moveSubMarker(sub);
			if (!top || (!wide.matches && !drawerOpen()) || wrap.scrollHeight <= wrap.clientHeight) return;
			var link = sub && !(wide.matches && isFolded()) && $('li.current > a, a[aria-current="page"]', sub);
			if (!link || !link.getClientRects().length) link = $('a.menu-top', top);
			if (!link || !link.getClientRects().length) link = $('.flxa-gh.has-current', menuEl);
			if (!link || !link.getClientRects().length) return;
			var box = wrap.getBoundingClientRect(), r = link.getBoundingClientRect();
			var head = $('.flxa-side-head', menuEl), foot = $('.flxa-side-foot', menuEl);
			var start = head && head.offsetHeight ? Math.max(box.top, head.getBoundingClientRect().bottom) : box.top;
			var end = foot && foot.offsetHeight ? Math.min(box.bottom, foot.getBoundingClientRect().top) : box.bottom;
			if (end <= start) return;
			if (r.top < start) wrap.scrollTop += Math.floor(r.top - start) - 4;
			else if (r.bottom > end) wrap.scrollTop += Math.ceil(r.bottom - end) + 4;
		});
	}
	function groupItems(sep) {
		var out = [];
		var n = sep.nextElementSibling;
		while (n && !n.classList.contains('flxa-group') && !n.classList.contains('flxa-side-foot') && !n.classList.contains('flxa-side-edit') && n.id !== 'collapse-menu') {
			if (n.classList.contains('menu-top')) out.push(n);
			n = n.nextElementSibling;
		}
		return out;
	}
	function isCur(li) { return li.classList.contains('current') || li.classList.contains('wp-has-current-submenu'); }
	/* Groups a page has opened stay open in this tab, so the menu keeps its place from page to page (also read by
	   flxa_menu_early_paint()). Closing one by hand wins. */
	var openedGroups = {};
	try { openedGroups = JSON.parse(sessionStorage.getItem('flxa-go') || '{}') || {}; } catch (e) { /* private mode */ }
	function groupClosed(sep, active) {
		var g = M.groups[sep.id];
		if (!g) return false;
		var key = g.key;
		if (active && !openedGroups[key]) {
			openedGroups[key] = 1;
			try { sessionStorage.setItem('flxa-go', JSON.stringify(openedGroups)); } catch (e) { /* private mode */ }
		}
		// Açık sayfanın grubu açık gelir; kişi onu açık sayfadayken kapattıysa (2) kapalı kalır.
		if (active && (sep === routedGroup || gc[key] !== 2)) return false;
		return key in gc ? !!gc[key] : !!g.collapsed && !openedGroups[key];
	}
	function paintGroups(reveal) {
		if (!menuEl) return;
		if (reveal === true) routedGroup = null;
		var groups = $$('li.flxa-group', menuEl).map(function (sep) {
			var items = groupItems(sep);
			var active = items.some(isCur);
			if (active && reveal === true) routedGroup = sep;
			var closed = groupClosed(sep, active);
			var pinned = M.groups[sep.id] && M.groups[sep.id].key === 'pinned';
			sep.classList.toggle('is-closed', closed);
			sep.classList.toggle('has-current', active);
			sep.classList.toggle('flxa-gpins', !!pinned);
			sep.setAttribute('aria-expanded', closed ? 'false' : 'true');
			var c = sep.querySelector('.flxa-gcount'), count = closed ? String(items.length) : '';
			if (c && c.textContent !== count) c.textContent = count;
			items.forEach(function (li) {
				li.classList.toggle('flxa-gc-hide', closed);
				li.classList.toggle('flxa-pin', !!pinned);
				li.classList.toggle('flxa-pin-wide', !!pinned && li.classList.contains('wp-has-current-submenu') && !!$('.wp-submenu li:not(.wp-submenu-head)', li));
			});
			return { items: items, closed: closed };
		});
		// Measure only the tail of each group, after every visibility change.
		groups.forEach(function (g) {
			if (g.closed) return;
			for (var i = g.items.length - 1; i >= 0; i--) {
				if (getComputedStyle(g.items[i]).display !== 'none') { g.last = g.items[i]; break; }
			}
		});
		groups.forEach(function (g) {
			g.items.forEach(function (li) { li.classList.toggle('flxa-glast', li === g.last); });
		});
	}
	if (menuEl) {
		$$('li.flxa-group', menuEl).forEach(function (sep) {
			var g = M.groups[sep.id];
			if (!g || !g.label) return;
			sep.setAttribute('aria-label', g.label);
			if (sep.querySelector('.flxa-gchev')) { sep.setAttribute('role', 'button'); sep.setAttribute('tabindex', '0'); sep.setAttribute('title', T.groupToggle); return; }
			sep.classList.add('flxa-gh');
			sep.setAttribute('role', 'button');
			sep.setAttribute('tabindex', '0');
			sep.setAttribute('title', T.groupToggle);
			sep.appendChild(el('span', { 'class': 'flxa-gcount' }));
			sep.appendChild(el('span', { 'class': 'flxa-gchev', html: B.icons.chevron }));
			sep.appendChild(el('span', { 'class': 'flxa-gmore', html: g.icon || (B.gicons && B.gicons[g.key]) || B.icons.more }));
		});
		menuEl.addEventListener('click', function (e) {
			var sep = e.target.closest('li.flxa-gh');
			if (!sep) return;
			if (wide.matches && isFolded()) { if (sep.classList.contains('is-closed')) gflyShow(sep); return; }
			if (sep === routedGroup) routedGroup = null;
			var g = M.groups[sep.id];
			gc[g.key] = sep.classList.contains('is-closed') ? 0 : (groupItems(sep).some(isCur) ? 2 : 1);
			store('flxa-gc', gc);
			paintGroups();
		});
		menuEl.addEventListener('keydown', function (e) {
			if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('li.flxa-gh')) { e.preventDefault(); e.target.click(); }
		});
		paintGroups();
		// Flux ekran kabuğu sayfa yenilemeden geçince yeni sayfanın grubu açılsın.
		d.addEventListener('flx:menu-marked', routeMenu);
		wide.addEventListener && wide.addEventListener('change', paintGroups);
		queueMenu();
		var autoFold = window.matchMedia('(max-width: 960px)');
		autoFold.addEventListener && autoFold.addEventListener('change', paintGroups);
	}

	/* One anchored flyout for groups AND plugin submenus; its outer node never changes. */
	var gfly = null, gflyT = 0, gflySep = null, gflyBody = null, gflyHead = null, gflyFocusBack = false;
	function gflyTrigger(item) { return item && (item.matches('li.flxa-gh') ? item : $('a.menu-top', item)); }
	function gflyHide(restore) {
		clearTimeout(gflyT);
		if (gfly) gfly.classList.remove('is-on');
		var trigger = gflyTrigger(gflySep);
		if (gflySep) gflySep.classList.remove('is-open');
		if (trigger) trigger.setAttribute('aria-expanded', 'false');
		gflySep = null;
		if (restore && trigger) { gflyFocusBack = true; trigger.focus(); gflyFocusBack = false; }
	}
	function gflyHovered() {
		return !!((gfly && (gfly.matches(':hover') || gfly.contains(d.activeElement))) || (gflySep && (gflySep.matches(':hover') || gflySep.contains(d.activeElement))));
	}
	function gflyLater() {
		clearTimeout(gflyT);
		gflyT = setTimeout(function check() {
			if (gflyHovered()) { gflyT = setTimeout(check, 250); return; }
			gflyHide();
		}, 300);
	}
	function gflyPosition() {
		if (!gflySep || !gfly || !gfly.classList.contains('is-on')) return;
		var aw = d.getElementById('adminmenuwrap'), r = gflySep.getBoundingClientRect();
		var ar = aw ? aw.getBoundingClientRect() : r;
		if (!isFolded() || !wide.matches || r.bottom < ar.top || r.top > ar.bottom) { gflyHide(); return; }
		var view = window.visualViewport, left = view ? view.offsetLeft : 0, top = view ? view.offsetTop : 0;
		var width = view ? view.width : window.innerWidth, height = view ? view.height : window.innerHeight;
		gfly.style.maxHeight = Math.max(80, height - 16) + 'px';
		gfly.style.maxWidth = Math.max(160, Math.min(280, width - ar.width - 24)) + 'px';
		var right = railRight(), x = right ? ar.left - 8 - gfly.offsetWidth : ar.right + 8;
		gfly.classList.toggle('is-right-rail', right);
		gfly.style.left = Math.round(Math.max(left + 8, Math.min(x, left + width - gfly.offsetWidth - 8))) + 'px';
		var y = Math.round(Math.max(top + 8, Math.min(r.top - 6, top + height - gfly.offsetHeight - 8)));
		gfly.style.top = y + 'px';
		gfly.style.setProperty('--flxa-fly-y', Math.round(Math.max(14, Math.min(gfly.offsetHeight - 14, r.top + r.height / 2 - y))) + 'px');
	}
	function gflyIcon(li, a) {
		var img = $('.wp-menu-image', a);
		if (!img) return null;
		var ic = img.cloneNode(true);
		ic.removeAttribute('id');
		$$('[id]', ic).forEach(function (node) { node.removeAttribute('id'); });
		ic.setAttribute('aria-hidden', 'true');
		ic.classList.add('flxa-gfly-ico');
		if (/\b(flxa-logo|flxa-lic|flxa-letter)\b/.test(li.className) || img.classList.contains('flxa-svgmask')) { $$('svg', ic).forEach(function (s) { s.remove(); }); }
		if (li.classList.contains('flxa-letter')) { ic.innerHTML = ''; ic.className = 'flxa-gfly-ico flxa-gfly-ch'; ic.textContent = li.getAttribute('data-flxa-ch') || getComputedStyle(img, '::before').content.replace(/^["']|["']$/g, '').replace(/^(none|normal)$/, ''); }
		else if (li.classList.contains('flxa-lic')) { ic.innerHTML = ''; ic.className = 'flxa-gfly-ico flxa-gfly-mask'; ic.style.setProperty('--flxa-i', getComputedStyle(img, '::before').getPropertyValue('--flxa-i')); }
		else if (li.classList.contains('flxa-logo')) { ic.innerHTML = ''; ic.className = 'flxa-gfly-ico flxa-gfly-logo'; ic.style.backgroundImage = getComputedStyle(img).backgroundImage; }
		else if (getComputedStyle(img).backgroundImage !== 'none') { ic.innerHTML = ''; ic.className = 'flxa-gfly-ico flxa-gfly-logo flxa-gfly-bg'; ic.style.backgroundImage = getComputedStyle(img).backgroundImage; }
		return ic;
	}
	function gflyLinkText(a) {
		var label = a.cloneNode(true);
		$$('.awaiting-mod, .update-plugins', label).forEach(function (badge) { badge.remove(); });
		return label.textContent.trim();
	}
	function gflyShow(item) {
		if (!isFolded() || !wide.matches) return;
		clearTimeout(gflyT);
		if (gflySep === item && gfly && gfly.classList.contains('is-on')) { gflyPosition(); return; }
		if (!gfly) {
			gflyHead = el('div', { 'class': 'flxa-gfly-head', id: 'flxa-gfly-title' });
			gflyBody = el('div', { 'class': 'flxa-gfly-body' });
			gfly = el('div', { id: 'flxa-gfly', role: 'menu', 'aria-labelledby': 'flxa-gfly-title' }, [gflyHead, gflyBody]);
			gfly.addEventListener('mouseenter', function () { clearTimeout(gflyT); });
			gfly.addEventListener('mouseleave', gflyLater);
			gfly.addEventListener('focusout', gflyLater);
			d.body.appendChild(gfly);
		}
		var old = gflyTrigger(gflySep);
		if (gflySep) gflySep.classList.remove('is-open');
		if (old) old.setAttribute('aria-expanded', 'false');
		var group = item.matches('li.flxa-gh'), main = $('a.menu-top', item);
		gflyHead.textContent = group ? (M.groups[item.id] || {}).label || '' : tipText(main);
		gflyBody.replaceChildren();
		var entries = group ? groupItems(item).map(function (li) { return { li: li, a: $('a.menu-top', li), icon: true }; }) : $$('.wp-submenu > li > a', item).filter(function (a) { return !a.parentElement.classList.contains('flxa-sub-more'); }).map(function (a) { return { li: a.parentElement, a: a }; });
		if (!entries.length && main) entries = [{ li: item, a: main }];
		entries.forEach(function (entry) {
			var a = entry.a, li = entry.li;
			if (!a) return;
			var row = el('a', { 'class': 'flxa-gfly-item', href: a.getAttribute('href') || '#', role: 'menuitem' });
			['target', 'rel'].forEach(function (key) { if (a.hasAttribute(key)) row.setAttribute(key, a.getAttribute(key)); });
			if (li.classList.contains('current') || a.getAttribute('aria-current') === 'page') row.setAttribute('aria-current', 'page');
			if (entry.icon) { row.style.setProperty('--flxa-t', getComputedStyle(li).getPropertyValue('--flxa-t')); var icon = gflyIcon(li, a); if (icon) row.appendChild(icon); }
			row.appendChild(el('span', { 'class': 'flxa-gfly-name', text: entry.icon ? tipText(a) : gflyLinkText(a) }));
			gflyBody.appendChild(row);
		});
		gflyBody.scrollTop = 0;
		gflySep = item;
		item.classList.add('is-open');
		var trigger = gflyTrigger(item);
		if (trigger) { trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-controls', 'flxa-gfly'); trigger.setAttribute('aria-expanded', 'true'); }
		gfly.classList.add('is-on');
		gflyPosition();
	}
	if (menuEl) {
		html.classList.add('flxa-unified-flyout');
		function flyoutItem(target) {
			var item = target.closest && target.closest('#adminmenu > li.menu-top, #adminmenu > li.flxa-gh.is-closed');
			return item && !item.classList.contains('flxa-side-head') ? item : null;
		}
		menuEl.addEventListener('mouseover', function (e) {
			if (!isFolded() || !wide.matches) return;
			var item = flyoutItem(e.target);
			if (item) gflyShow(item); else if (gflySep) gflyLater();
		});
		menuEl.addEventListener('focusin', function (e) { if (!gflyFocusBack) { var item = flyoutItem(e.target); if (item) gflyShow(item); } });
		menuEl.addEventListener('focusout', gflyLater);
		menuEl.addEventListener('mouseleave', function () { if (gflySep) gflyLater(); });
		d.addEventListener('keydown', function (e) {
			if (!gfly || !gflySep) return;
			var inFlyout = gfly.contains(e.target), from = gflyTrigger(gflySep) === e.target;
			if (!inFlyout && !from) return;
			if (e.key === 'Escape' || inFlyout && e.key === 'ArrowLeft') { e.preventDefault(); gflyHide(true); return; }
			if (from && e.key === 'ArrowRight') { e.preventDefault(); var first = $('a', gflyBody); if (first) first.focus(); return; }
			if (inFlyout && /^(ArrowDown|ArrowUp|Home|End)$/.test(e.key)) {
				e.preventDefault(); var links = $$('a', gflyBody), i = links.indexOf(d.activeElement);
				var next = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : (i + (e.key === 'ArrowUp' ? links.length - 1 : 1)) % links.length;
				if (links[next]) links[next].focus();
			}
		});
		d.addEventListener('pointerdown', function (e) { if (gflySep && !gfly.contains(e.target) && !menuEl.contains(e.target)) gflyHide(); });
		var gaw = d.getElementById('adminmenuwrap');
		if (gaw) gaw.addEventListener('scroll', gflyPosition, { passive: true });
		if (window.visualViewport) { window.visualViewport.addEventListener('resize', gflyPosition); window.visualViewport.addEventListener('scroll', gflyPosition); }
	}

	/* ───────── Sağ tık: sabitle, Diğer'e taşı, sırala ───────── */
	function saveMenu(op, slug, extra) {
		var data = { op: op, slug: slug || '' };
		Object.keys(extra || {}).forEach(function (k) { data[k] = extra[k]; });
		return post('flxa_menu_user', data).then(function (r) { return r.json(); }).then(function (j) {
			if (!j || !j.success) throw new Error('x');
			toast(T.saved);
		}).catch(function () { toast(T.error); });
	}
	function ensureSep(key, label, before) {
		var id = 'flxa-g-' + key;
		var sep = d.getElementById(id);
		if (sep) return sep;
		sep = el('li', { 'class': 'wp-menu-separator flxa-group flxa-gh', id: id, role: 'button', tabindex: '0', title: T.groupToggle, 'aria-label': label }, [el('div', { 'class': 'separator' })]);
		sep.querySelector('.separator').setAttribute('data-label', label);
		sep.appendChild(el('span', { 'class': 'flxa-gcount' }));
		sep.appendChild(el('span', { 'class': 'flxa-gchev', html: B.icons.chevron }));
		sep.appendChild(el('span', { 'class': 'flxa-gmore', html: B.icons.more }));
		M.groups[id] = { key: key, label: label, collapsed: key === 'other', n: 0 };
		var css = d.getElementById('flxa-vars');
		if (css) css.appendChild(d.createTextNode('#' + id + ' .separator::after{content:' + JSON.stringify(label) + '}'));
		menuEl.insertBefore(sep, before || null);
		return sep;
	}
	function lastOf(sep) { var it = groupItems(sep); return it.length ? it[it.length - 1] : sep; }
	function placeAfter(node, ref) { ref.parentNode.insertBefore(node, ref.nextSibling); }
	function firstGroup() { return $('li.flxa-group', menuEl); }
	function footEl() { return $('li.flxa-side-foot', menuEl); }
	function goHome(li, slug) {
		var ref = M.home[slug] && d.getElementById(M.home[slug]);
		var refSlug = ref && M.ids[ref.id];
		if (ref && ref !== li && ref.parentNode === menuEl && !(refSlug && (M.pins.indexOf(refSlug) !== -1 || M.away.indexOf(refSlug) !== -1))) placeAfter(li, ref);
		else return false;
		return true;
	}
	function moveLive(op, slug) {
		var li = liOf(slug);
		if (!li || !menuEl) return false;
		if (op === 'pin') {
			var ps = ensureSep('pinned', T.pinned, firstGroup());
			placeAfter(li, lastOf(ps));
			M.pins = M.pins.filter(function (s) { return s !== slug; }).concat([slug]);
			M.away = M.away.filter(function (s) { return s !== slug; });
		} else if (op === 'away') {
			var os = d.getElementById('flxa-g-other') || ensureSep('other', T.other, footEl());
			placeAfter(li, lastOf(os));
			M.away.push(slug);
			M.pins = M.pins.filter(function (s) { return s !== slug; });
		} else if (op === 'unpin' || op === 'back') {
			if (!goHome(li, slug)) return false;
			M.pins = M.pins.filter(function (s) { return s !== slug; });
			M.away = M.away.filter(function (s) { return s !== slug; });
		}
		var la = li.querySelector('a.menu-top');
		if (la) { if (M.pins.indexOf(slug) !== -1) la.setAttribute('draggable', 'true'); else la.removeAttribute('draggable'); }
		li.classList.add('flxa-flash');
		setTimeout(function () { li.classList.remove('flxa-flash'); }, 900);
		paintGroups();
		return true;
	}
	function menuAct(op, slug) {
		var live = moveLive(op, slug);
		saveMenu(op, slug).then(function () { if (!live) location.reload(); });
	}
	function pinMove(slug, dir) {
		var i = M.pins.indexOf(slug);
		var j = i + dir;
		if (i < 0 || j < 0 || j >= M.pins.length) return;
		var li = liOf(slug), other = liOf(M.pins[j]);
		if (li && other) { if (dir < 0) other.parentNode.insertBefore(li, other); else placeAfter(li, other); }
		M.pins.splice(i, 1);
		M.pins.splice(j, 0, slug);
		saveMenu('order', '', { pins: JSON.stringify(M.pins) });
	}

	var ctx;
	function closeCtx() { if (ctx) { ctx.remove(); ctx = null; } }
	function openCtx(x, y, li) {
		closeCtx();
		var slug = slugOf(li);
		if (!slug) return;
		var a = li.querySelector('a.menu-top');
		var pinned = M.pins.indexOf(slug) !== -1;
		var away = M.away.indexOf(slug) !== -1;
		var items = [];
		items.push(pinned ? { l: T.unpin, i: B.icons.pin, run: function () { menuAct('unpin', slug); } } : { l: T.pin, i: B.icons.pin, run: function () { menuAct('pin', slug); } });
		if (pinned) {
			if (M.pins.indexOf(slug) > 0) items.push({ l: T.moveUp, i: B.icons.up, run: function () { pinMove(slug, -1); } });
			if (M.pins.indexOf(slug) < M.pins.length - 1) items.push({ l: T.moveDown, i: B.icons.down, run: function () { pinMove(slug, 1); } });
		} else {
			items.push(away ? { l: T.back, i: B.icons.inbox, run: function () { menuAct('back', slug); } } : { l: T.away, i: B.icons.inbox, run: function () { menuAct('away', slug); } });
		}
		if (a) items.push({ sep: 1 }, { l: T.newTab, i: B.icons.external, run: function () { window.open(a.href, '_blank'); } });
		if (M.editUrl) items.push({ l: T.editMenu, i: B.icons.menu, run: function () { location.href = M.editUrl; } });
		ctx = el('ul', { 'class': 'flxa-ctx', role: 'menu' });
		items.forEach(function (it) {
			if (it.sep) { ctx.appendChild(el('li', { 'class': 'flxa-ctx-sep', role: 'separator' })); return; }
			var b = el('button', { type: 'button', role: 'menuitem', html: it.i || '' }, [el('span', { text: it.l })]);
			b.addEventListener('click', function () { closeCtx(); it.run(); });
			ctx.appendChild(el('li', {}, [b]));
		});
		// Keep the long-press menu inside the mobile sheet's focus scope.
		(li.closest('.flxa-sidebar-sheet') || d.body).appendChild(ctx);
		var r = ctx.getBoundingClientRect();
		ctx.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
		ctx.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
		var f = ctx.querySelector('button');
		if (f) f.focus();
	}
	if (menuEl) {
		menuEl.addEventListener('contextmenu', function (e) {
			var li = e.target.closest('li.menu-top');
			if (!li || !slugOf(li) || e.shiftKey) return;
			e.preventDefault();
			openCtx(e.clientX, e.clientY, li);
		});
		/* Dokunmatik: uzun basma. */
		var lp;
		menuEl.addEventListener('touchstart', function (e) {
			var li = e.target.closest('li.menu-top');
			if (!li || !slugOf(li)) return;
			var t = e.touches[0];
			lp = setTimeout(function () { lp = 'fired'; openCtx(t.clientX, t.clientY, li); }, 550);
		}, { passive: true });
		['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) {
			menuEl.addEventListener(ev, function (e) {
				if (lp === 'fired' && ev === 'touchend') e.preventDefault();
				if (lp !== 'fired') clearTimeout(lp);
				lp = null;
			});
		});
	}
	d.addEventListener('click', function (e) { if (ctx && !ctx.contains(e.target)) closeCtx(); });
	d.addEventListener('keydown', function (e) {
		if (!ctx) return;
		if (e.key === 'Escape') { closeCtx(); return; }
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			var bs = $$('button', ctx), i = bs.indexOf(d.activeElement);
			bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
		}
	});
	window.addEventListener('scroll', closeCtx, true);
	window.addEventListener('resize', closeCtx);

	/* Sabitlenenler: sürükleyerek sırala. */
	if (menuEl) {
		var pd = null;
		menuEl.addEventListener('dragstart', function (e) {
			var li = e.target.closest && e.target.closest('li.menu-top');
			var slug = slugOf(li);
			if (!slug || M.pins.indexOf(slug) === -1) return;
			pd = li;
			li.classList.add('is-drag');
			try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', slug); } catch (er) { /* eski tarayıcı */ }
		});
		menuEl.addEventListener('dragover', function (e) {
			if (!pd) return;
			var li = e.target.closest('li.menu-top');
			if (!li || li === pd || M.pins.indexOf(slugOf(li)) === -1) return;
			e.preventDefault();
			var r = li.getBoundingClientRect();
			if (e.clientY < r.top + r.height / 2) li.parentNode.insertBefore(pd, li); else placeAfter(pd, li);
		});
		menuEl.addEventListener('dragend', function () {
			if (!pd) return;
			pd.classList.remove('is-drag');
			pd = null;
			var sep = d.getElementById('flxa-g-pinned');
			if (!sep) return;
			var order = groupItems(sep).map(slugOf).filter(Boolean);
			if (order.join() !== M.pins.join()) { M.pins = order; saveMenu('order', '', { pins: JSON.stringify(order) }); }
		});
		M.pins.forEach(function (s) { var li = liOf(s); if (li) { var a = li.querySelector('a.menu-top'); if (a) a.setAttribute('draggable', 'true'); } });
	}

	/* ───────── Başlangıç modülleri: filtreler yerinde yenilenir ───────── */
	d.addEventListener('change', function (e) {
		var s = e.target.closest && e.target.closest('select[data-flxa-wf]');
		if (!s) return;
		var box = s.closest('[data-flxa-widget]');
		if (!box) return;
		var prefs = {};
		$$('select[data-flxa-wf]', box).forEach(function (x) { prefs[x.getAttribute('data-flxa-wf')] = x.value; });
		box.classList.add('is-loading');
		post('flxa_widget', { widget: box.getAttribute('data-flxa-widget'), prefs: JSON.stringify(prefs) })
			.then(function (r) { return r.json(); })
			.then(function (j) { if (j && j.success) box.innerHTML = j.data.html; else toast(T.error); })
			.catch(function () { toast(T.error); })
			.finally(function () { box.classList.remove('is-loading'); });
	});

	/* ───────── Hızlı görev ───────── */
	var tm;
	function taskModal() {
		if (!B.task) return;
		if (tm) { tm.hidden = false; tm.querySelector('[name=title]').focus(); return; }
		tm = el('div', { 'class': 'flxa-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.newTask });
		var f = el('form', { 'class': 'flxa-modal-box' });
		f.innerHTML = '<h2>' + T.newTask + '</h2>' +
			'<label class="flxa-field"><span>' + T.taskTitle + '</span><input type="text" name="title" required maxlength="200" autocomplete="off"></label>' +
			'<div class="flxa-field-row"><label class="flxa-field"><span>' + T.taskList + '</span><select name="list" required></select></label>' +
			'<label class="flxa-field"><span>' + T.taskDue + '</span><input type="date" data-flx-date name="due"></label>' +
			'<label class="flxa-field"><span>' + T.taskPrio + '</span><select name="priority"><option value="0">' + T.noPrio + '</option></select></label></div>' +
			'<label class="flxa-check-l"><input type="checkbox" name="mine" value="1" checked> ' + T.taskMine + '</label>' +
			'<p class="flxa-modal-err" hidden></p>' +
			'<div class="flxa-modal-actions"><button type="button" class="button" data-close>' + T.cancel + '</button><button type="submit" class="button button-primary">' + T.create + '</button></div>';
		tm.appendChild(f);
		d.body.appendChild(tm);
		function close() { tm.hidden = true; }
		tm.addEventListener('click', function (e) { if (e.target === tm || e.target.closest('[data-close]')) close(); });
		tm.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
		post('flxa_task_form').then(function (r) { return r.json(); }).then(function (j) {
			if (!j || !j.success) return;
			var ls = f.querySelector('[name=list]'), ps = f.querySelector('[name=priority]');
			j.data.lists.forEach(function (l) { ls.appendChild(el('option', { value: l.id, text: (l.space ? l.space + ' / ' : '') + l.name })); });
			if (j.data.last) ls.value = String(j.data.last);
			j.data.priorities.forEach(function (p) { ps.appendChild(el('option', { value: p.id, text: p.label })); });
		});
		f.addEventListener('submit', function (e) {
			e.preventDefault();
			var err = f.querySelector('.flxa-modal-err');
			var btn = f.querySelector('[type=submit]');
			btn.disabled = true;
			err.hidden = true;
			post('flxa_task_create', {
				title: f.title.value, list: f.list.value, due: f.due.value, priority: f.priority.value, mine: f.mine.checked ? 1 : ''
			}).then(function (r) { return r.json(); }).then(function (j) {
				if (!j || !j.success) { err.textContent = (j && j.data && j.data.message) || T.error; err.hidden = false; return; }
				close();
				f.title.value = '';
				toastLink(T.taskDone, T.open, j.data.url);
				var w = $('[data-flxa-widget="tasks"] select[data-flxa-wf]');
				if (w) w.dispatchEvent(new Event('change', { bubbles: true }));
			}).catch(function () { err.textContent = T.error; err.hidden = false; })
				.finally(function () { btn.disabled = false; });
		});
		setTimeout(function () { f.title.focus(); }, 20);
	}
	function toastLink(msg, label, url) {
		var t = $('#flxa-toast');
		if (!t) return;
		t.innerHTML = '';
		t.appendChild(d.createTextNode(msg + ' '));
		t.appendChild(el('a', { href: url, text: label }));
		t.hidden = false;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { t.hidden = true; }, 5000);
	}
	d.addEventListener('click', function (e) {
		if (e.target.closest('[data-flxa-task]') && B.task) { e.preventDefault(); taskModal(); }
	});

	/* Simgesi boş kalan menü öğelerine (eklentinin kendi CSS'i yoksa) baş harf rozeti. */
	function iconFallback() {
		var css = '';
		$$('#adminmenu > li.menu-top').forEach(function (li) {
			if (/\b(flxa-logo|flxa-lic|flxa-letter)\b/.test(li.className)) return;
			var box = $('.wp-menu-image', li);
			if (!box || box.classList.contains('flxa-svgmask')) return;
			var img = $('img', box);
			if (img && img.getAttribute('src')) return;
			var cs = getComputedStyle(box);
			if (cs.backgroundImage && cs.backgroundImage !== 'none') return;
			var bc = getComputedStyle(box, '::before').content;
			if (bc && bc !== 'none' && bc !== 'normal' && bc !== '""' && bc !== "''") return;
			if ($('svg, i, span', box)) return;
			var name = $('.wp-menu-name', li);
			var t = name ? (name.childNodes[0] && name.childNodes[0].nodeType === 3 ? name.childNodes[0].nodeValue : name.textContent) : '';
			t = (t || '').trim();
			var c = t ? t.charAt(0) : '\u2022';
			c = c === 'i' ? '\u0130' : c.toLocaleUpperCase('tr');
			li.classList.add('flxa-letter');
			li.setAttribute('data-flxa-ch', c);
			if (li.id) css += '#adminmenu #' + li.id.replace(/([^\w-])/g, '\\$1') + ' div.wp-menu-image::before{content:"' + c.replace(/["\\]/g, '') + '"!important}';
		});
		if (css) d.head.appendChild(el('style', { id: 'flxa-letters', text: css }));
	}
	if (d.readyState === 'complete') iconFallback();
	else window.addEventListener('load', iconFallback);

	// Animate the existing nodes. A document-wide snapshot also fades menu icons on full page loads.
	var sideTimer;
	function sideAnim() {
		if (!wide.matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		html.classList.add('flxa-side-anim');
		clearTimeout(sideTimer);
		sideTimer = setTimeout(function () { html.classList.remove('flxa-side-anim'); }, 280);
	}
	d.addEventListener('click', function (e) {
		if (e.target.closest && e.target.closest('#collapse-button')) sideAnim();
	}, true);

	/* ───────── Daraltılmış menü: alt menü konumu ve ad ipucu ───────── */
	var tip = null;
	function railOn() { return d.body.classList.contains('folded') || (d.body.classList.contains('auto-fold') && window.innerWidth <= 960); }
	function tipText(a) {
		var n = $('.wp-menu-name', a);
		if (n) {
			var c = n.childNodes[0];
			return ((c && c.nodeType === 3 ? c.nodeValue : n.textContent) || '').trim();
		}
		return (a.getAttribute('aria-label') || a.getAttribute('title') || a.textContent || '').trim();
	}
	function tipHide() { if (tip) tip.classList.remove('is-on'); }
	var amenu = d.getElementById('adminmenu');
	if (amenu) {
		amenu.addEventListener('mouseover', function (e) {
			if (!railOn() || window.innerWidth <= 782) return;
			var a = e.target.closest('.flxa-side-head a, .flxa-side-head button, .flxa-side-foot a, .flxa-side-foot button');
			if (!a) { tipHide(); return; }
			var t = tipText(a);
			if (!t) { tipHide(); return; }
			if (!tip) { tip = el('div', { id: 'flxa-tip', role: 'tooltip' }); d.body.appendChild(tip); }
			tip.textContent = t;
			var rr = a.getBoundingClientRect();
			tip.style.left = Math.round(rr.right + 10) + 'px';
			tip.style.top = Math.round(rr.top + rr.height / 2 - 13) + 'px';
			tip.classList.add('is-on');
			if (railRight()) tip.style.left = Math.max(8, Math.round(rr.left - 10 - tip.offsetWidth)) + 'px';
		});
		amenu.addEventListener('mouseleave', function () { tipHide(); });
		var aw = d.getElementById('adminmenuwrap');
		if (aw) aw.addEventListener('scroll', tipHide, { passive: true });
		/* Sayfa değişince menü aynı kaydırma yerinde açılsın (ilk boyamada menu early paint geri koyar). */
		if (aw) window.addEventListener('pagehide', function () { try { sessionStorage.setItem('flxa-ms', String(aw.scrollTop)); } catch (e) {} });
	}

	var botBar = d.getElementById('flxa-bottom');

	/* ───────── Güvenli alan: panel kabuğunun (üst çubuk, sol menü, Flux AI paneli, mobil alt bar) kapladığı kenarlar ─────────
	   html'de --flxa-safe-top/right/bottom/left (px) olarak durur, değişince window'a 'flxa:safearea' olayı gider.
	   Eklentiler tam ekran sayfa ve modallarını bu boşluklara göre yerleştirir; JS'ten FLXA.safeArea(). */
	var SAFE = { top: 0, right: 0, bottom: 0, left: 0 }, safeT = 0;
	function edge(id, side) {
		var n = d.getElementById(id);
		if (!n) return 0;
		var cs = getComputedStyle(n);
		if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
		var r = n.getBoundingClientRect();
		if (r.width < 1 || r.height < 1) return 0;
		if (side === 'top') return r.top <= 1 ? Math.max(0, Math.round(r.bottom)) : 0;
		if (side === 'left') return r.left <= 1 && r.right < window.innerWidth / 2 ? Math.max(0, Math.round(r.right)) : 0;
		if (side === 'bottom') return r.bottom >= window.innerHeight - 1 ? Math.max(0, Math.round(window.innerHeight - r.top)) : 0;
		return 0;
	}
	function safeCalc() {
		safeT = 0;
		var ai = html.classList.contains('flxai-docked') ? parseFloat(getComputedStyle(html).getPropertyValue('--flxai-w')) || 0 : 0;
		var n = {
			top: edge('wpadminbar', 'top'),
			right: window.innerWidth >= 1024 ? Math.round(ai) : 0,
			bottom: html.classList.contains('flxa-kb') ? 0 : edge('flxa-bottom', 'bottom'),
			left: window.innerWidth > 782 ? edge('adminmenuwrap', 'left') : 0
		};
		if (n.top === SAFE.top && n.right === SAFE.right && n.bottom === SAFE.bottom && n.left === SAFE.left) return;
		SAFE = n;
		for (var k in n) html.style.setProperty('--flxa-safe-' + k, n[k] + 'px');
		try { window.dispatchEvent(new CustomEvent('flxa:safearea', { detail: B.safeArea() })); } catch (e) {}
	}
	function safeLater() { if (!safeT) safeT = requestAnimationFrame(safeCalc); }
	B.safeArea = function () { return { top: SAFE.top, right: SAFE.right, bottom: SAFE.bottom, left: SAFE.left }; };
	safeCalc();
	window.addEventListener('resize', safeLater);
	window.addEventListener('flxai:layout', safeLater);
	if (window.ResizeObserver) {
		var safeRO = new ResizeObserver(safeLater);
		['wpadminbar', 'adminmenuwrap', 'flxa-bottom'].forEach(function (id) { var n = d.getElementById(id); if (n) safeRO.observe(n); });
	}
	if (window.MutationObserver) new MutationObserver(safeLater).observe(html, { attributes: true, attributeFilter: ['class'] });
	var aw2 = d.getElementById('adminmenuwrap');
	if (aw2) aw2.addEventListener('transitionend', safeLater);

	/* ───────── Modal açıkken: modal sol menüyü / üst çubuğu örtmüyorsa onlar da karartılır (html.flxa-dim-side / flxa-dim-bar),
	   tıklanamaz. Mobilde alt bar arkaya alınır (Kaydet düğmeleri altında kalmasın). Modal kendini [aria-modal="true"] ya da
	   [data-flxa-modal] ile işaretler; kabuğu karartmasın istenirse [data-flxa-nodim]. Elle: FLXA.modal(true|false). */
	if (window.MutationObserver) {
		var MODAL_SEL = '[aria-modal="true"], [data-flxa-modal], .media-modal, .wc-backbone-modal, #TB_window';
		var modalT = 0, forced = 0;
		/* Gerçekten ekranda açık mı: React tabanlı eklentiler (Site Kit, WooCommerce Admin, Jetpack…) kapalı yan panel /
		   diyaloglarını DOM'da tutar; aria-hidden, inert, opacity 0 ya da ekran dışına (translateX(100%)) kaydırılmış olurlar.
		   Bunlar modal sayılmaz, yoksa kabuk sebepsiz kararır. */
		var shown = function (n) {
			if (n.closest('[hidden], [aria-hidden="true"], [inert], .flxa-pal')) return false;
			var cs = getComputedStyle(n);
			if (cs.display === 'none' || cs.visibility === 'hidden') return false;
			var r = n.getBoundingClientRect();
			var vw = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
			var vh = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
			if (vw < 40 || vh < 40) return false;
			for (var p = n, op = 1; p && p.nodeType === 1; p = p.parentElement) {
				op *= parseFloat(getComputedStyle(p).opacity);
				if (!(op >= 0.05)) return false;
			}
			return true;
		};
		/* Kabuk parçası modalın arkasında mı (modalın kendi perdesi zaten örtüyorsa ikinci kez karartma) */
		var bare = function (id, x, y) {
			var n = d.getElementById(id);
			if (!n || !n.getBoundingClientRect().width) return false;
			var t = d.elementFromPoint(x, y);
			return !!(t && n.contains(t));
		};
		/* Tam sayfa açılan detay (ör. Görev detayı): içerik alanını opak biçimde tümüyle kaplıyor, perde yok; kabuk karartılmaz */
		var alpha = function (c) { var m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 0; var p = m[1].split(/[ ,\/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
		var fullPage = function (m) {
			var r = m.getBoundingClientRect(), a = B.safeArea();
			var w = window.innerWidth - a.left - a.right, h = window.innerHeight - a.top - a.bottom;
			return r.width >= w * 0.95 && r.height >= h * 0.9 && alpha(getComputedStyle(m).backgroundColor) >= 0.95;
		};
		var setCls = function (c, on) { if (html.classList.contains(c) !== on) html.classList.toggle(c, on); };
		var modalCheck = function () {
			modalT = 0;
			var list = $$(MODAL_SEL).filter(shown), on = forced > 0 || list.length > 0;
			var dim = on && (forced > 0 || list.some(function (m) { return !m.closest('[data-flxa-nodim]') && !fullPage(m); }));
			setCls('flxa-modal-open', on);
			/* Önce karartmayı kaldırıp ölç, sonra gerekiyorsa koy (karartılmış öğe tıklanamaz olduğundan ölçümü bozmasın) */
			setCls('flxa-dim-side', false); setCls('flxa-dim-bar', false);
			if (!dim) return;
			var mobile = window.innerWidth <= 782;
			setCls('flxa-dim-side', !mobile && bare('adminmenuwrap', 8, Math.round(window.innerHeight / 2)));
			setCls('flxa-dim-bar', bare('wpadminbar', Math.round(window.innerWidth / 2), 8));
		};
		B.modal = function (on) { forced = Math.max(0, forced + (on ? 1 : -1)); modalCheck(); };
		new MutationObserver(function () { if (!modalT) modalT = requestAnimationFrame(modalCheck); })
			.observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style', 'aria-hidden', 'open', 'aria-modal', 'inert'] });
		/* Açılış/kapanış animasyonu bitince (opacity / transform) yeniden ölç */
		var modalAnim = function (e) {
			var t = e.target;
			if (t && t.nodeType === 1 && (t.closest(MODAL_SEL) || t.querySelector(MODAL_SEL)) && !modalT) modalT = requestAnimationFrame(modalCheck);
		};
		d.addEventListener('transitionend', modalAnim, true);
		d.addEventListener('animationend', modalAnim, true);
		modalCheck();
	}

	/* ───────── Mobil alt bar: klavye açıkken gizlenir (yazı alanına odak ya da görünür alan küçülünce) ───────── */
	if (botBar) {
		var KB_SEL = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=color]):not([type=file]), textarea, select, [contenteditable=""], [contenteditable="true"]';
		var kbFocus = false;
		var kbSet = function () {
			var vv = window.visualViewport;
			var shrunk = !!vv && window.innerHeight - vv.height > 150;
			var on = window.innerWidth <= 782 && (kbFocus || shrunk);
			if (html.classList.contains('flxa-kb') !== on) html.classList.toggle('flxa-kb', on);
		};
		/* Alandan çıkınca bar hemen geri gelmez: dokunulan düğme (ör. Kaydet) tıklama bitmeden yerinden kayar, dokunuş boşa giderdi */
		var kbTimer = 0, kbDown = false;
		var kbLeave = function () {
			clearTimeout(kbTimer);
			kbTimer = setTimeout(function () {
				if (kbDown) return kbLeave();
				var a = d.activeElement;
				kbFocus = !!(a && a.matches && a.matches(KB_SEL));
				kbSet();
			}, 120);
		};
		d.addEventListener('pointerdown', function () { kbDown = true; }, true);
		['pointerup', 'pointercancel', 'dragend'].forEach(function (n) { d.addEventListener(n, function () { kbDown = false; }, true); });
		d.addEventListener('focusin', function (e) {
			if (e.target.matches && e.target.matches(KB_SEL)) { clearTimeout(kbTimer); kbFocus = true; kbSet(); } else kbLeave();
		});
		d.addEventListener('focusout', kbLeave);
		if (window.visualViewport) window.visualViewport.addEventListener('resize', kbSet);
	}

	/* ───────── Üst bar: sığmayanlar "…" menüsüne ───────── */
	var abRoot = d.getElementById('wp-admin-bar-root-default');
	var abSec = d.getElementById('wp-admin-bar-top-secondary');
	var abMore = null, abMoved = [];
	function abFit() {
		var bar = d.getElementById('wpadminbar');
		if (!bar || !abRoot || !abSec) { d.documentElement.classList.add('flxa-abfit'); return; }
		if (abMore) {
			abMoved.forEach(function (li) { abRoot.insertBefore(li, abMore); });
			abMoved = [];
			abMore.style.display = 'none';
		}
		var mob = window.innerWidth <= 782;
		var avail = bar.clientWidth - abSec.getBoundingClientRect().width - (mob ? 0 : 12);
		function used() {
			var w = 0;
			Array.prototype.forEach.call(abRoot.children, function (li) { if (li.offsetParent !== null) w += li.getBoundingClientRect().width; });
			return w;
		}
		d.documentElement.classList.add('flxa-abfit');
		if (used() <= avail) return;
		if (!abMore) {
			abMore = el('li', { id: 'wp-admin-bar-flxa-more', 'class': 'menupop' }, [
				el('a', { 'class': 'ab-item', href: '#', role: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', title: T.more || '', 'aria-label': T.more || '', html: B.icons.more || '…' }),
				el('div', { 'class': 'ab-sub-wrapper' }, [el('ul', { 'class': 'ab-submenu', id: 'wp-admin-bar-flxa-more-default' })])
			]);
			abRoot.appendChild(abMore);
			var btn = abMore.firstChild;
			btn.addEventListener('click', function (e) {
				e.preventDefault();
				var on = abMore.classList.toggle('is-open');
				btn.setAttribute('aria-expanded', on ? 'true' : 'false');
			});
			d.addEventListener('click', function (e) { if (abMore && !abMore.contains(e.target)) abMore.classList.remove('is-open'); });
		}
		abMore.style.display = '';
		var list = abMore.querySelector('.ab-submenu');
		var keep = /^wp-admin-bar-(menu-toggle|wp-logo|site-name|flxa-more)$/;
		var kids = Array.prototype.slice.call(abRoot.children);
		for (var i = kids.length - 1; i >= 0 && used() > avail; i--) {
			var li = kids[i];
			if (keep.test(li.id) || li.offsetParent === null) continue;
			list.insertBefore(li, list.firstChild);
			abMoved.unshift(li);
			// Telefonda üst bar yalnız simge gösterir; menüde adı görünsün.
			var ai = li.querySelector(':scope > .ab-item');
			if (ai && !ai.hasAttribute('data-flxa-l')) {
				var lb = li.querySelector(':scope > .ab-item .ab-label');
				var nm = (lb && lb.textContent.trim()) || ai.getAttribute('aria-label') || ai.getAttribute('title') || '';
				if (!nm) { var sr = ai.querySelector('.screen-reader-text'); nm = sr ? sr.textContent.trim() : ''; }
				var own = ai.cloneNode(true);
				Array.prototype.forEach.call(own.querySelectorAll('.screen-reader-text'), function (x) { x.remove(); });
				if (nm && !own.textContent.trim()) ai.setAttribute('data-flxa-l', nm.slice(0, 40));
			}
		}
	}
	var abT;
	window.addEventListener('resize', function () { clearTimeout(abT); abT = setTimeout(abFit, 120); });
	if (d.fonts && d.fonts.ready) d.fonts.ready.then(abFit);
	abFit();

	/* ───────── Koyu tema koruması: eklentilerin sabit beyaz kutuları ve koyu yazıları ───────── */
	function rgb(v) {
		var m = v && v.match(/rgba?\(([^)]+)\)/), k = 1;
		if (!m) {
			// color-mix() sonuçları "color(srgb r g b / a)" biçiminde (0-1 aralığı) gelir.
			m = v && v.match(/color\(srgb ([^)]+)\)/);
			k = 255;
		}
		if (!m) return null;
		var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
		return { r: p[0] * k, g: p[1] * k, b: p[2] * k, a: p.length > 3 ? p[3] : 1 };
	}
	// A gradient over the whole box is its background too: the average of the gradient's colours.
	function gradBg(cs) {
		var all = /gradient\(/.test(cs.backgroundImage) && /^(auto|cover|100%( 100%)?)$/.test(cs.backgroundSize) ? cs.backgroundImage.match(/(?:rgba?|color)\([^()]*\)/g) : null;
		var list = (all || []).map(rgb).filter(Boolean);
		return list.length ? list.reduce(function (s, c) {
			['r', 'g', 'b', 'a'].forEach(function (k) { s[k] += c[k] / list.length; });
			return s;
		}, { r: 0, g: 0, b: 0, a: 0 }) : null;
	}
	// Yazının gerçekte üstünde durduğu zemin: ilk opak arka plan. Koyulaştırılacaksa null (koyu sayılır).
	function effBg(e, dark) {
		for (var x = e; x && x !== d.body; x = x.parentElement) {
			if (dark.indexOf(x) !== -1) return null;
			var cs = getComputedStyle(x), b = gradBg(cs);
			if (b && b.a > 0.5) return b;
			b = rgb(cs.backgroundColor);
			if (b && b.a > 0.5) return b;
		}
		return null;
	}
	function lum(c) { return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; }
	function sat(c) { return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b); }
	var dgDone = [];
	var DG_FIELD = /^(INPUT|TEXTAREA|SELECT)$/;
	var DG_SKIP = /^(IMG|SVG|PATH|CANVAS|VIDEO|IFRAME|BR|SCRIPT|STYLE|OPTION|NOSCRIPT|PICTURE|SOURCE|HR)$/;
	function hasText(n) {
		for (var c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.nodeValue.trim()) return true;
		return false;
	}
	function dgSet(n, prop, val) {
		dgDone.push([n, prop, n.style.getPropertyValue(prop), n.style.getPropertyPriority(prop)]);
		n.style.setProperty(prop, val, 'important');
	}
	function dgClear() {
		dgDone.forEach(function (x) { x[0].style.removeProperty(x[1]); if (x[2]) x[0].style.setProperty(x[1], x[2], x[3]); });
		dgDone = [];
	}
	// A React screen colours itself from the panel's variables (docs/flx-admin/TEMA.md): correcting it costs a scan per
	// update and leaves stale inline colours behind. Other content inside one (.flx-raw: PHP forms, previews) is still corrected.
	function dgOwn(e) { return !!(e.closest && e.closest('.flux-root')) && !e.closest('.flx-raw'); }
	// A small box with a colour of its own is a sample (palette, label colour): it shows that colour in both themes.
	function dgSample(e, r) { return r.width <= 64 && r.height <= 64 && !!e.style.backgroundColor && !hasText(e); }
	var SIDES = ['Top', 'Right', 'Bottom', 'Left'];
	function inFlux(e) {
		for (var x = e; x && x !== d.body; x = x.parentElement) {
			if (typeof x.className === 'string' && /(^|\s)flx/.test(x.className)) return true;
		}
		return false;
	}
	// Kenarlıklar: açık zemin için yazılmış beyaz/açık gri çizgiler koyu zeminde parlar; siyah kenarlıklar
	// (Material radyo/onay kutusu, çerçeveli alanlar) ise hiç görünmez.
	function dgBorders(e, cs, darkBg, todo) {
		var eb, ebDone = false, small = null;
		for (var i = 0; i < 4; i++) {
			var s = SIDES[i], w = parseFloat(cs['border' + s + 'Width']);
			if (!w || cs['border' + s + 'Style'] === 'none' || cs['border' + s + 'Style'] === 'hidden') continue;
			var bc = rgb(cs['border' + s + 'Color']);
			if (!bc || bc.a < 0.15 || sat(bc) > 40) continue;
			var L = lum(bc), light = L > 0.72, black = L < 0.1 && bc.a > 0.3;
			if (!light && !black) continue;
			if (!ebDone) { eb = effBg(e, darkBg); ebDone = true; }
			if (eb && lum(eb) > 0.5) return; // açık bir kutunun içi: dokunma
			if (light) { todo.push([e, 'border-' + s.toLowerCase() + '-color', 'var(--flxa-border)']); continue; }
			if (inFlux(e)) return;
			if (small === null) { var r = e.getBoundingClientRect(); small = r.width <= 48 && r.height <= 48; }
			todo.push([e, 'border-' + s.toLowerCase() + '-color', small ? 'var(--flxa-muted)' : 'var(--flxa-border-strong)']);
		}
	}
	// SVG: grafik zeminleri (beyaz dikdörtgen), ızgara çizgileri, koyu gri yazı/logo dolguları.
	function dgSvg(root, darkBg, todo) {
		var svgs = root.getElementsByTagName('svg'), n = Math.min(svgs.length, 400), budget = 4000;
		for (var i = 0; i < n && budget > 0; i++) {
			var sv = svgs[i];
			if (sv.ownerSVGElement || dgOwn(sv)) continue; // iç içe svg, dıştaki ile taranır
			var r = sv.getBoundingClientRect();
			if (!r.width || !r.height) continue;
			var eb = effBg(sv.parentElement || sv, darkBg);
			if (eb && lum(eb) > 0.5) continue; // açık zemin üstündeki simge/logo zaten okunur
			var big = r.width > 200 && r.height > 100, area = r.width * r.height;
			var kids = sv.querySelectorAll('text, tspan, rect, path, circle, ellipse, polygon, line, polyline');
			for (var k = 0; k < kids.length && budget > 0; k++, budget--) {
				var e = kids[k], cs = getComputedStyle(e), tag = e.tagName.toLowerCase();
				var f = rgb(cs.fill), st = rgb(cs.stroke);
				if (tag === 'text' || tag === 'tspan') {
					if (f && f.a > 0.3 && lum(f) < 0.45 && sat(f) < 40) todo.push([e, 'fill', big ? 'var(--flxa-muted)' : 'var(--flxa-text)']);
					continue;
				}
				if (big) {
					if (f && f.a > 0.5 && lum(f) > 0.85 && sat(f) < 20) {
						var b = e.getBoundingClientRect();
						todo.push([e, 'fill', b.width * b.height > area * 0.3 ? 'transparent' : 'var(--flxa-border)']);
					}
					if (st && st.a > 0.3 && lum(st) > 0.8 && sat(st) < 20) todo.push([e, 'stroke', 'var(--flxa-border)']);
				} else if (r.width <= 320 && r.height <= 96 && f && f.a > 0.5 && lum(f) < 0.45 && sat(f) < 30) {
					// Yazı biçimli logo (ör. "Site Kit") ve siyah simgeler: koyu zeminde görünmez, metin rengine çekilir.
					todo.push([e, 'fill', 'var(--flxa-text)']);
				}
			}
		}
	}
	// Koruma sayfa çizilmeden uygulanır: <head> koyu modda #wpbody-content'i gizler (html.flxa-dg),
	// ilk tarama burada, script çalışır çalışmaz yapılır ve içerik açılır. Sonradan eklenen (JS ile çizilen)
	// kutular MutationObserver geri çağrısında, yani bir sonraki boyamadan önce taranır: açık kutu önce
	// beyaz görünüp sonra koyulaşmaz.
	function dgOn() { return html.classList.contains('flxa-dark') && !d.body.classList.contains('flxa-appmode'); }
	function dgScan(list) {
		if (!dgOn()) return;
		if (!list) {
			var root = d.getElementById('wpbody');
			if (!root) return;
			list = root.getElementsByTagName('*');
		}
		var n = Math.min(list.length, 6000), todo = [], darkBg = [];
		for (var i = 0; i < n; i++) {
			var e = list[i];
			if (DG_SKIP.test(e.tagName.toUpperCase()) || e instanceof SVGElement || dgOwn(e)) continue;
			var cs = getComputedStyle(e);
			if (cs.display === 'none') continue;
			var bg = rgb(cs.backgroundColor);
			if (bg && bg.a > 0.5 && lum(bg) > 0.8 && cs.backgroundImage === 'none') {
				var r = e.getBoundingClientRect();
				if ((r.width * r.height > 900 && !dgSample(e, r)) || e.tagName === 'TD' || e.tagName === 'TR') {
					todo.push([e, 'background-color', sat(bg) > 14 ? 'var(--flxa-surface-2)' : 'var(--flxa-surface)']);
					darkBg.push(e);
					var bc = rgb(cs.borderTopColor);
					if (bc && lum(bc) > 0.7 && parseFloat(cs.borderTopWidth) > 0) todo.push([e, 'border-color', 'var(--flxa-border)']);
				}
			}
			var c = rgb(cs.color);
			var eb = c && lum(c) < 0.36 && hasText(e) ? effBg(e, darkBg) : null;
			// Açık bir rozet/düğme üstündeki koyu yazı zaten okunur; dokunma (yoksa açık zeminde açık yazı olur).
			if (c && lum(c) < 0.36 && hasText(e) && !(eb && lum(eb) > 0.5)) {
				todo.push([e, 'color', sat(c) > 50 ? 'color-mix(in srgb, ' + cs.color + ' 45%, #fff)' : 'var(--flxa-text)']);
			} else if (c && lum(c) < 0.36 && DG_FIELD.test(e.tagName) && !((eb = effBg(e, darkBg)) && lum(eb) > 0.5)) {
				// Eklentilerin kendi giriş alanları (ör. Material): yazı koyu kalıp zeminde kayboluyor.
				todo.push([e, 'color', 'var(--flxa-text)']);
				todo.push([e, '-webkit-text-fill-color', 'var(--flxa-text)']);
			}
			dgBorders(e, cs, darkBg, todo);
		}
		var svgRoot = root || (Array.prototype.some.call(list, function (x) { return x.tagName && x.tagName.toLowerCase() === 'svg'; }) ? d.getElementById('wpbody') : null);
		if (svgRoot) dgSvg(svgRoot, darkBg, todo);
		if (!todo.length) return;
		// Kutuların kendi transition'ı varsa beyazdan koyuya geçiş canlandırılır (yine yanıp söner): yazım anında kapalı.
		html.classList.add('flxa-dg-now');
		todo.forEach(function (t) { dgSet(t[0], t[1], t[2]); });
		void html.offsetWidth;
		html.classList.remove('flxa-dg-now');
	}
	/**
	 * Değişen düğümler: eklenenler ve alt ağaçları, içi dolan kapsayıcı (boşken 0 px olduğu için atlanmıştı),
	 * görünür olan (class / style / hidden) öğenin alt ağacı. Üst sınır: büyük değişimde tam tarama ertelenir.
	 */
	function dgPush(list, x, deep) {
		if (!x || x.nodeType !== 1 || !x.isConnected || list.length >= 3000) return;
		list.push(x);
		if (!deep) return;
		var sub = x.getElementsByTagName('*');
		for (var k = 0; k < sub.length && list.length < 3000; k++) list.push(sub[k]);
	}
	function dgChanged(muts) {
		var list = [];
		for (var i = 0; i < muts.length && list.length < 3000; i++) {
			var m = muts[i];
			if (dgOwn(m.target) && !(m.target.querySelector && m.target.querySelector('.flx-raw'))) continue;
			if (m.type === 'attributes') { dgPush(list, m.target, true); continue; }
			dgPush(list, m.target, false);
			for (var j = 0; j < m.addedNodes.length; j++) dgPush(list, m.addedNodes[j], true);
		}
		if (list.length) dgScan(list);
		return list.length > 0;
	}
	var dgT;
	function dgLater() { clearTimeout(dgT); dgT = setTimeout(dgScan, 250); }
	if (window.MutationObserver) {
		new MutationObserver(function () {
			if (html.classList.contains('flxa-dark')) dgLater(); else if (dgDone.length) dgClear();
		}).observe(html, { attributes: true, attributeFilter: ['class'] });
		var wpb = d.getElementById('wpbody');
		if (wpb) {
			var dgMo = new MutationObserver(function (muts) {
				if (!dgOn() || !dgChanged(muts)) return;
				dgMo.takeRecords(); // korumanın kendi style yazımları yeniden tarama tetiklemesin
				dgLater();
			});
			dgMo.observe(wpb, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
		}
	}
	try { dgScan(); } finally { html.classList.remove('flxa-dg'); }
	if (d.readyState !== 'complete') window.addEventListener('load', function () { dgScan(); });

	/* Başlangıç: Ekran ayarları / Yardım başlık satırındaki düğmelerin yanında */
	var heroAct = $('.flxa-hero-actions'), sml = d.getElementById('screen-meta-links');
	if (heroAct && sml) heroAct.insertBefore(sml, heroAct.firstChild);

	/* ───────── Alt menüler: az kullanılanlar sonda kapalı "Diğer" altında ───────── */
	var SUB_RARE = /(ayar|setting|şablon|template|kayıtlar|\blog\b|\(log\)|kuyru|queue|sağlayıcı|provider|sistem kontrol|system check|system status|içe aktar|dışa aktar|import|export|lisans|licen|yardım|\bhelp\b|entegrasyon|integration|webhook|gelişmiş|advanced|hakkında|about|uzantı|extension|araçlar|\btools\b|durum|status)/i;
	var SUB_CORE = /^menu-(dashboard|posts|media|pages|comments|appearance|plugins|users|tools|settings)$/;
	var subAway = (M.subAway || []).slice(), subKeep = (M.subKeep || []).slice();
	function subKey(a) { return a ? (a.getAttribute('href') || '') : ''; }
	function subText(a) {
		var c = a && a.childNodes[0];
		return ((c && c.nodeType === 3 ? c.nodeValue : (a ? a.textContent : '')) || '').trim();
	}
	function subOpenKey(top) { return 'flxa-subopen-' + (top.id || ''); }
	function syncOther(ul) {
		var btn = $('.flxa-sub-more > a', ul);
		if (!btn) return;
		var open = !!$('li.flxa-sub-rare.current', ul);
		try { open = open || localStorage.getItem(subOpenKey(ul.parentElement)) === '1'; } catch (e) {}
		ul.classList.toggle('flxa-sub-open', open);
		btn.setAttribute('aria-expanded', open ? 'true' : 'false');
	}
	function subLayout(top) {
		var ul = $('.wp-submenu', top);
		if (!ul) return;
		var old = $('li.flxa-sub-more', ul);
		if (old) old.remove();
		var items = $$(':scope > li', ul).filter(function (li) { return !li.classList.contains('wp-submenu-head'); });
		if (!items.length) return;
		var auto = !SUB_CORE.test(top.id || '');
		var rare = [];
		items.forEach(function (li, i) {
			li.classList.remove('flxa-sub-rare');
			var a = $('a', li), k = subKey(a);
			var r = subAway.indexOf(k) !== -1 || (auto && i > 0 && subKeep.indexOf(k) === -1 && SUB_RARE.test(subText(a)));
			if (r) rare.push(li);
		});
		// Tek bir az kullanılan öğe için "Diğer" açılmaz; öğe olduğu yerde görünür.
		if (rare.length < 2 || rare.length === items.length) return;
		rare.forEach(function (li) { li.classList.add('flxa-sub-rare'); ul.appendChild(li); });
		/* href YOK: "#" adresi geçerli sayfaya çözülür; Flux ekran kabuğu (sayfa yenilemeden geçiş) bunu menüde
		   geçerli sayfa sanıp "Diğer" satırını ve üst grubu seçili gösteriyordu. */
		var btn = el('a', { role: 'button', tabindex: '0' }, [
			el('span', { text: T.other || 'Diğer' }),
			el('span', { 'class': 'flxa-sub-n', text: String(rare.length) }),
			el('span', { 'class': 'flxa-sub-chev', html: B.icons.chevron || '' })
		]);
		function flip(e) {
			e.preventDefault();
			e.stopPropagation();
			var on = ul.classList.toggle('flxa-sub-open');
			btn.setAttribute('aria-expanded', on ? 'true' : 'false');
			try { localStorage.setItem(subOpenKey(top), on ? '1' : '0'); } catch (er) {}
		}
		btn.addEventListener('click', flip);
		btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') flip(e); });
		ul.insertBefore(el('li', { 'class': 'flxa-sub-more' }, [btn]), rare[0]);
		syncOther(ul);
	}
	$$('#adminmenu > li.menu-top .wp-submenu').forEach(function (ul) {
		$$(':scope > li', ul).forEach(function (li, i) { li.setAttribute('data-flxa-i', i); });
	});
	$$('#adminmenu > li.menu-top').forEach(subLayout);
	function subAct(op, a, top) {
		var k = subKey(a);
		if (!k) return;
		subAway = subAway.filter(function (x) { return x !== k; });
		subKeep = subKeep.filter(function (x) { return x !== k; });
		if (op === 'subaway') subAway.push(k); else subKeep.push(k);
		var ul = $('.wp-submenu', top);
		// Önce özgün sıraya dön, sonra yeniden diz.
		if (ul) $$(':scope > li[data-flxa-i]', ul).sort(function (x, y) { return x.getAttribute('data-flxa-i') - y.getAttribute('data-flxa-i'); }).forEach(function (li) { ul.appendChild(li); });
		subLayout(top);
		saveMenu(op, k);
	}
	if (menuEl) {
		menuEl.addEventListener('contextmenu', function (e) {
			var sli = e.target.closest('.wp-submenu > li:not(.wp-submenu-head):not(.flxa-sub-more)');
			if (!sli || e.shiftKey) return;
			var a = $('a', sli), top = sli.closest('li.menu-top');
			if (!a || !top) return;
			e.preventDefault();
			e.stopPropagation();
			closeCtx();
			var rare = sli.classList.contains('flxa-sub-rare');
			var items = [
				rare ? { l: T.back, i: B.icons.inbox, run: function () { subAct('subback', a, top); } } : { l: T.away, i: B.icons.inbox, run: function () { subAct('subaway', a, top); } },
				{ sep: 1 },
				{ l: T.newTab, i: B.icons.external, run: function () { window.open(a.href, '_blank'); } }
			];
			ctx = el('ul', { 'class': 'flxa-ctx', role: 'menu' });
			items.forEach(function (it) {
				if (it.sep) { ctx.appendChild(el('li', { 'class': 'flxa-ctx-sep', role: 'separator' })); return; }
				var b = el('button', { type: 'button', role: 'menuitem', html: it.i || '' }, [el('span', { text: it.l })]);
				b.addEventListener('click', function () { closeCtx(); it.run(); });
				ctx.appendChild(el('li', {}, [b]));
			});
			d.body.appendChild(ctx);
			var r = ctx.getBoundingClientRect();
			ctx.style.left = Math.min(e.clientX, window.innerWidth - r.width - 8) + 'px';
			ctx.style.top = Math.min(e.clientY, window.innerHeight - r.height - 8) + 'px';
			var f = ctx.querySelector('button');
			if (f) f.focus();
		}, true);
	}

	/* ───────── Sayfa yükleniyor: üstte ince ilerleme çubuğu ─────────
	   Bağlantıya / form gönderimine basınca hemen başlar; yeni sayfa gelince zaten kaybolur. İndirme gibi
	   sayfa değişmeyen durumlarda 12 sn sonra kendiliğinden söner. */
	(function () {
		var bar = el('div', { id: 'flxa-progress', 'aria-hidden': 'true' });
		d.body.appendChild(bar);
		var tm = 0;
		function stop() { clearTimeout(tm); html.classList.remove('flxa-loading'); }
		function start() {
			stop();
			void bar.offsetWidth; // animasyon baştan başlasın
			html.classList.add('flxa-loading');
			tm = setTimeout(stop, 12000);
		}
		window.FLXA_PROGRESS = { start: start, stop: stop };
		window.addEventListener('click', function (e) {
			if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			var a = e.target.closest && e.target.closest('a[href]');
			if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
			var u;
			try { u = new URL(a.href, location.href); } catch (x) { return; }
			if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return;
			if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
			start();
		});
		window.addEventListener('submit', function (e) {
			var f = e.target;
			if (e.defaultPrevented || (f.target && f.target !== '_self')) return;
			start();
		});
		window.addEventListener('pageshow', stop);
	})();


	/* Üçüncü parti menü simgeleri (data:image/svg, çoğu beyaz): açık temada görünmüyordu. Maske olarak
	   kullanılıp çizgi simgeler gibi kutucuk rengine boyanır (açık ve koyu temada okunur). */
	(function () {
		var els = document.querySelectorAll('#adminmenu li.menu-top:not(.flxa-logo):not(.flxa-lic):not(.flxa-letter) div.wp-menu-image.svg');
		for (var i = 0; i < els.length; i++) {
			var bg = els[i].style.backgroundImage || '';
			if (bg.indexOf('data:image/svg') === -1) { continue; }
			els[i].style.setProperty('--flxa-svg', bg);
			els[i].classList.add('flxa-svgmask');
		}
	})();

})();

/* 1.17.0: telefonda <details> ⋯ menüleri alttan pencere (admin.css): dışına dokununca ya da bir öğe seçilince kapanır,
   açıkken sayfa kaymaz. Masaüstünde davranış değişmez. */
( function () {
	var mq = window.matchMedia ? window.matchMedia( '(max-width: 782px)' ) : null;
	var SHEET = ':scope > :is([class*="menu"],[class*="pop"],[class*="drop"]):not(summary):not(.flxa-nosheet)';
	function panel( det ) {
		try {
			return det.querySelector( SHEET );
		} catch ( e ) {
			return null;
		}
	}
	function sync() {
		var open = mq && mq.matches && !! [].some.call( document.querySelectorAll( '#wpbody details[open]' ), panel );
		document.body.classList.toggle( 'flxa-sheet-open', open );
	}
	document.addEventListener( 'toggle', sync, true );
	document.addEventListener(
		'click',
		function ( e ) {
			if ( ! mq || ! mq.matches ) {
				return;
			}
			[].forEach.call( document.querySelectorAll( '#wpbody details[open]' ), function ( det ) {
				var p = panel( det );
				if ( ! p ) {
					return;
				}
				var sum = det.querySelector( ':scope > summary' );
				if ( sum && sum.contains( e.target ) ) {
					return;
				}
				// Öğe seçildi (bağlantı/düğme) ya da pencerenin dışına dokunuldu: kapat. Pencere içindeki boşluk kapatmaz.
				if ( ! p.contains( e.target ) || e.target.closest( 'a[href],button,[role=menuitem],input[type=submit]' ) ) {
					setTimeout( function () {
						det.removeAttribute( 'open' );
						sync();
					}, 0 );
				}
			} );
		},
		true
	);
} )();

/* 1.17.0: dar ekranda yatay kayan sekme satırlarında (ortak Tabs .flx-tabs ve klasik .nav-tab-wrapper) seçili sekme
   görünür kalsın; sayfa dikey kaymaz, yalnız sekme satırı kayar. Sekme değişince de (React) yeniden ortalanır. */
( function () {
	var SEL = '.flx-tabs, .nav-tab-wrapper';
	var ACT = '.is-active, .nav-tab-active, [aria-current="page"], [aria-selected="true"]';
	function center( nav ) {
		if ( ! nav || nav.scrollWidth <= nav.clientWidth + 1 ) {
			return;
		}
		var el = nav.querySelector( ACT );
		// Yalnız seçili sekme değişince: kullanıcı satırı elle kaydırırken geri çekilmez.
		if ( ! el || nav.flxaTab === el ) {
			return;
		}
		nav.flxaTab = el;
		var left = el.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
		if ( left < nav.scrollLeft || left + el.offsetWidth > nav.scrollLeft + nav.clientWidth ) {
			nav.scrollLeft = Math.max( 0, left - ( nav.clientWidth - el.offsetWidth ) / 2 );
		}
	}
	function all() {
		[].forEach.call( document.querySelectorAll( SEL ), center );
	}
	var t = 0;
	function soon() {
		clearTimeout( t );
		t = setTimeout( all, 60 );
	}
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', soon );
	} else {
		soon();
	}
	window.addEventListener( 'load', soon );
	if ( window.MutationObserver ) {
		var root = document.getElementById( 'wpbody' ) || document.body;
		new MutationObserver( function ( list ) {
			for ( var i = 0; i < list.length; i++ ) {
				var n = list[ i ].target;
				if ( n && n.closest && n.closest( SEL ) ) {
					soon();
					return;
				}
				if ( list[ i ].addedNodes.length ) {
					soon();
					return;
				}
			}
		} ).observe( root, { childList: true, subtree: true, attributes: true, attributeFilter: [ 'class', 'aria-current', 'aria-selected' ] } );
	}
} )();
