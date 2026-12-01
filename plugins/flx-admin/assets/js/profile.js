/* Flux Admin · profil ekranı: özet kartı + sekmeler + kartlar. Çekirdek formu bozmaz; alanlar yerinde kalır. */
/* global FLXA_PROFILE */
(function () {
	'use strict';
	var P = window.FLXA_PROFILE;
	var d = document;
	var form = d.getElementById('your-profile');
	var wrap = d.querySelector('.wrap');
	function reveal() { d.body.classList.remove('flxa-pf-pending'); }
	if (!P || !form || !wrap) { reveal(); return; }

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
	if (!groups.length) { reveal(); return; }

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
		'<div class="flxa-pf-av"></div>' +
		'<div class="flxa-pf-id"><h2 class="flxa-pf-name">' + esc(u.name) + '</h2>' +
		'<div class="flxa-pf-sub"><span>@' + esc(u.login) + '</span>' + roles + (u.self ? '<span class="flxa-pf-you">' + esc(P.i18n.you) + '</span>' : '') + '</div></div>' +
		(chips ? '<ul class="flxa-pf-chips">' + chips + '</ul>' : '');

	initAvatar(hero.querySelector('.flxa-pf-av'));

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
	Array.prototype.forEach.call(form.querySelectorAll('.user-profile-picture'), function (r) { r.hidden = true; });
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
	reveal();
	/* Eklentiler sonradan bölüm eklerse (ör. React/JS ile) yeniden gruplanmaz; sunucu çıktısı beklenir. */

	/* Avatar: tıkla = fotoğraf yükle, üzerine gelince kaldır / renk-yazı düzenle. */
	function initAvatar(box) {
		var A = P.avatar;
		if (!box || !A) return;
		var T = P.i18n;
		var img = el('img', 'flxa-pf-avatar');
		img.alt = '';
		img.width = 80; img.height = 80;
		var pick = el('button', 'flxa-pf-av-pick', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>');
		pick.type = 'button'; pick.title = T.changePhoto; pick.setAttribute('aria-label', T.changePhoto);
		var del = el('button', 'flxa-pf-av-del', '&times;');
		del.type = 'button'; del.title = T.removePhoto; del.setAttribute('aria-label', T.removePhoto);
		var sty = el('button', 'flxa-pf-av-style', '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>');
		sty.type = 'button'; sty.title = T.styleAvatar; sty.setAttribute('aria-label', T.styleAvatar);
		var file = el('input'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/gif,image/webp'; file.hidden = true;
		[img, pick, del, sty, file].forEach(function (n) { box.appendChild(n); });
		var pop = null;

		function paint() {
			img.src = A.url;
			box.classList.toggle('has-photo', !!A.hasPhoto);
			del.hidden = !A.hasPhoto;
			sty.hidden = !!A.hasPhoto;
		}
		function apply(res) {
			if (res && res.success && res.data) { A = P.avatar = res.data; paint(); return true; }
			var msg = (res && res.data && res.data.message) || T.failed;
			if (window.flxDialog && window.flxDialog.toast) window.flxDialog.toast(msg, { type: 'error' });
			return false;
		}
		function send(fields, fileObj) {
			var f = new FormData();
			f.append('action', 'flxa_avatar');
			f.append('nonce', A.nonce);
			f.append('user_id', A.userId);
			Object.keys(fields).forEach(function (k) { f.append(k, fields[k]); });
			if (fileObj) f.append('file', fileObj);
			box.classList.add('is-busy');
			return fetch(A.ajax, { method: 'POST', body: f, credentials: 'same-origin' })
				.then(function (r) { return r.json(); })
				.catch(function () { return null; })
				.then(function (res) { box.classList.remove('is-busy'); return apply(res); });
		}
		pick.addEventListener('click', function () { closePop(); file.click(); });
		img.addEventListener('click', function () { if (A.hasPhoto || !pop) file.click(); });
		file.addEventListener('change', function () {
			var fo = file.files && file.files[0];
			file.value = '';
			if (!fo) return;
			if (fo.size > A.maxMb * 1024 * 1024) { apply({ success: false, data: { message: T.failed } }); return; }
			send({ op: 'upload' }, fo);
		});
		del.addEventListener('click', function (e) {
			e.stopPropagation();
			var go = function () { send({ op: 'remove' }); };
			if (window.flxDialog && window.flxDialog.confirm) {
				window.flxDialog.confirm({ title: T.removeTitle, message: T.removeText, ok: T.remove, danger: true }).then(function (ok) { if (ok) go(); });
			} else { go(); }
		});

		function closePop() { if (pop) { pop.remove(); pop = null; } }
		sty.addEventListener('click', function (e) {
			e.stopPropagation();
			if (pop) { closePop(); return; }
			var bg = A.bg;
			pop = el('div', 'flxa-pf-pop');
			var sw = el('div', 'flxa-pf-swatches');
			function mark() {
				Array.prototype.forEach.call(sw.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-bg') === bg ? 'true' : 'false'); });
			}
			A.presets.forEach(function (p) {
				var b = el('button', 'flxa-pf-sw');
				b.type = 'button'; b.setAttribute('data-bg', p.id); b.title = p.id;
				b.style.background = 'linear-gradient(135deg,' + p.c1 + ',' + p.c2 + ')';
				b.addEventListener('click', function () { bg = p.id; mark(); });
				sw.appendChild(b);
			});
			var colorIn = el('input'); colorIn.type = 'color'; colorIn.title = T.customColor;
			colorIn.value = /^#[0-9a-f]{6}$/i.test(bg) ? bg : '#4f7df3';
			colorIn.addEventListener('input', function () { bg = colorIn.value; mark(); });
			var textIn = el('input', 'flxa-pf-pop-text'); textIn.type = 'text'; textIn.maxLength = 3; textIn.value = A.text;
			var lblC = el('div', 'flxa-pf-pop-l', esc(T.avatarColor));
			var lblT = el('label', 'flxa-pf-pop-l', esc(T.avatarText)); lblT.appendChild(textIn);
			var row = el('div', 'flxa-pf-pop-row');
			var save = el('button', 'button button-primary', esc(T.save)); save.type = 'button';
			var auto = el('button', 'button', esc(T.reset)); auto.type = 'button';
			row.appendChild(save); row.appendChild(auto);
			var colRow = el('div', 'flxa-pf-pop-colors'); colRow.appendChild(sw); colRow.appendChild(colorIn);
			[lblC, colRow, lblT, row].forEach(function (n) { pop.appendChild(n); });
			pop.addEventListener('click', function (ev) { ev.stopPropagation(); });
			save.addEventListener('click', function () { send({ op: 'style', bg: bg, text: textIn.value }).then(function (ok) { if (ok) closePop(); }); });
			auto.addEventListener('click', function () { send({ op: 'style', bg: '', text: '' }).then(function (ok) { if (ok) closePop(); }); });
			box.appendChild(pop);
			mark();
		});
		d.addEventListener('click', function (e) { if (pop && !box.contains(e.target)) closePop(); });
		d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(); });
		paint();
	}
})();
