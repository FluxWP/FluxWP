/* Flux Admin · profil ekranı: özet kartı + sekmeler + kartlar. Çekirdek formu bozmaz; alanlar yerinde kalır. */
/* global FLXA_PROFILE */
(function () {
	'use strict';
	var P = window.FLXA_PROFILE;
	var d = document;
	var form = d.getElementById('your-profile');
	var wrap = d.querySelector('.wrap');
	if (!P || !form || !wrap) return;

	function el(tag, cls, html) {
		var n = d.createElement(tag);
		if (cls) n.className = cls;
		if (html != null) n.innerHTML = html;
		return n;
	}
	function esc(s) { var t = d.createElement('span'); t.textContent = s == null ? '' : s; return t.innerHTML; }

	/* 1. Bölümleri bul: her h2 (ya da kendi h2'si olan div) yeni bir grup başlatır. */
	var groups = [];
	var cur = null;
	Array.prototype.slice.call(form.children).forEach(function (n) {
		if (n.classList.contains('submit') || n.tagName === 'INPUT' || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
		if (n.tagName === 'H2' || n.tagName === 'H3') {
			cur = { head: n, nodes: [n] };
			groups.push(cur);
		} else if (n.tagName === 'DIV' && n.querySelector(':scope > h2')) {
			cur = null;
			groups.push({ head: n.querySelector('h2'), nodes: [n] });
		} else if (cur) {
			cur.nodes.push(n);
		}
	});
	if (!groups.length) return;

	/* 2. Sekme tanımları + her gruba sekme ata. */
	var tabs = P.tabs.slice();
	var tabById = {};
	tabs.forEach(function (t) { t.groups = []; tabById[t.id] = t; });
	var other = tabById.other || tabs[tabs.length - 1];

	function pickTab(g) {
		var attr = g.head.getAttribute('data-flxa-tab') || (g.nodes[0].getAttribute && g.nodes[0].getAttribute('data-flxa-tab'));
		if (attr && tabById[attr]) return tabById[attr];
		for (var i = 0; i < tabs.length; i++) {
			var m = tabs[i].match || [];
			for (var j = 0; j < m.length; j++) {
				var hit = g.nodes.some(function (n) {
					try { return n.matches && (n.matches(m[j]) || n.querySelector(m[j])); } catch (e) { return false; }
				});
				if (hit) return tabs[i];
			}
		}
		var title = (g.head.textContent || '').toLowerCase();
		for (var k = 0; k < tabs.length; k++) {
			var tt = tabs[k].title || [];
			for (var l = 0; l < tt.length; l++) {
				try { if (new RegExp(tt[l], 'i').test(title)) return tabs[k]; } catch (e) { /* geçersiz regex */ }
			}
		}
		return other;
	}

	groups.forEach(function (g) {
		var card = el('section', 'flxa-pf-card');
		g.nodes[0].parentNode.insertBefore(card, g.nodes[0]);
		g.nodes.forEach(function (n) { card.appendChild(n); });
		g.head.classList.add('flxa-pf-card-title');
		if (card.querySelector('#color-picker, #application-passwords-section, .wp-list-table, .application-passwords-list-table')) card.classList.add('is-wide');
		g.card = card;
		pickTab(g).groups.push(g);
	});

	/* 3. Özet kartı. */
	var hero = el('div', 'flxa-pf-hero');
	var u = P.user;
	var roles = (u.roles || []).map(function (r) { return '<span class="flxa-pf-role">' + esc(r) + '</span>'; }).join('');
	var chips = (P.chips || []).map(function (c) {
		return '<li class="flxa-pf-chip">' + (c.icon || '') + '<span class="flxa-pf-chip-l">' + esc(c.label) + '</span><b>' + esc(c.value) + '</b></li>';
	}).join('');
	hero.innerHTML =
		'<img class="flxa-pf-avatar" src="' + esc(u.avatar) + '" alt="" width="80" height="80">' +
		'<div class="flxa-pf-id"><h2 class="flxa-pf-name">' + esc(u.name) + '</h2>' +
		'<div class="flxa-pf-sub"><span>@' + esc(u.login) + '</span>' + roles + (u.self ? '<span class="flxa-pf-you">' + esc(P.i18n.you) + '</span>' : '') + '</div></div>' +
		(chips ? '<ul class="flxa-pf-chips">' + chips + '</ul>' : '');

	var av = hero.querySelector('.flxa-pf-avatar');
	av.addEventListener('error', function () {
		var f = el('span', 'flxa-pf-avatar is-fallback', esc((u.name || u.login || '?').charAt(0).toUpperCase()));
		av.replaceWith(f);
	});

	/* 4. Sekme çubuğu + paneller (yalnız dolu sekmeler). */
	var shown = tabs.filter(function (t) { return t.groups.length; });
	var bar = el('div', 'flxa-pf-tabs');
	bar.setAttribute('role', 'tablist');
	bar.setAttribute('aria-label', P.i18n.tabs);
	var panels = {};
	shown.forEach(function (t) {
		var b = el('button', 'flxa-pf-tab', (t.icon || '') + '<span>' + esc(t.label) + '</span>');
		b.type = 'button';
		b.id = 'flxa-pf-tab-' + t.id;
		b.setAttribute('role', 'tab');
		b.setAttribute('aria-controls', 'flxa-pf-panel-' + t.id);
		b.addEventListener('click', function () { select(t.id, true); });
		t.btn = b;
		bar.appendChild(b);
		var p = el('div', 'flxa-pf-panel');
		p.id = 'flxa-pf-panel-' + t.id;
		p.setAttribute('role', 'tabpanel');
		p.setAttribute('aria-labelledby', b.id);
		t.groups.forEach(function (g) { p.appendChild(g.card); });
		panels[t.id] = p;
	});

	var submit = form.querySelector(':scope > .submit');
	shown.forEach(function (t) { if (submit) form.insertBefore(panels[t.id], submit); else form.appendChild(panels[t.id]); });
	form.insertBefore(bar, form.firstChild);
	var h1 = wrap.querySelector('h1');
	(h1 && h1.parentNode === wrap ? h1 : wrap.firstElementChild).insertAdjacentElement('afterend', hero);
	form.classList.add('flxa-pf-form');
	d.body.classList.add('flxa-pf');

	function select(id, push) {
		shown.forEach(function (t) {
			var on = t.id === id;
			t.btn.classList.toggle('is-on', on);
			t.btn.setAttribute('aria-selected', on ? 'true' : 'false');
			t.btn.tabIndex = on ? 0 : -1;
			panels[t.id].hidden = !on;
		});
		if (push) {
			try { history.replaceState(null, '', '#' + id); } catch (e) { /* yoksay */ }
		}
	}
	bar.addEventListener('keydown', function (e) {
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
		var i = shown.findIndex(function (t) { return t.btn.classList.contains('is-on'); });
		var n = shown[(i + (e.key === 'ArrowRight' ? 1 : -1) + shown.length) % shown.length];
		select(n.id, true);
		n.btn.focus();
	});

	var start = (location.hash || '').slice(1);
	select(tabById[start] && tabById[start].groups.length ? start : shown[0].id, false);

	/* Gizli sekmedeki geçersiz alan: tarayıcı odaklanamaz; sekmeyi aç. */
	form.addEventListener('invalid', function (e) {
		var p = e.target.closest && e.target.closest('.flxa-pf-panel');
		if (p && p.hidden) select(p.id.replace('flxa-pf-panel-', ''), true);
	}, true);
	/* Eklentiler sonradan bölüm eklerse (ör. React/JS ile) yeniden gruplanmaz; sunucu çıktısı beklenir. */
})();
