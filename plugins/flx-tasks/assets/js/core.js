/* Flux Tasks — doküman düzenleyicisinin çekirdeği: çeviri, DOM yardımcıları, simgeler, biçimlendirme.
 * Veri, menü, pencere ve bildirimler React ekranından gelir (packages/modules/src/tasks/docs.tsx: bridge). */
(function () {
	'use strict';
	var B = window.FLXG_BOOT || {};
	var Y = (window.FLXG = window.FLXG || {});
	Y.B = B;

	/* ---------------- Çeviri ---------------- */
	var I18N = B.i18n || {};
	Y.t = function (s, vars) {
		var out = Object.prototype.hasOwnProperty.call(I18N, s) && I18N[s] ? I18N[s] : s;
		if (vars) {
			Object.keys(vars).forEach(function (k) {
				out = out.split('{' + k + '}').join(vars[k]);
			});
		}
		return out;
	};
	var t = Y.t;

	/* ---------------- DOM ---------------- */
	function h(tag, attrs) {
		var el;
		var m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag) || [];
		el = document.createElement(m[1] || 'div');
		(m[2] || '').replace(/([.#])([\w-]+)/g, function (_, k, v) {
			if (k === '.') el.classList.add(v);
			else el.id = v;
		});
		var start = 1;
		if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !Array.isArray(attrs)) {
			start = 2;
			// HTML yalnız açık 'html' anahtarından girer; diğer öznitelik değerleri hiçbir zaman HTML olarak yorumlanmaz.
			if (attrs.html !== null && attrs.html !== undefined && attrs.html !== false) el.innerHTML = attrs.html;
			Object.keys(attrs).forEach(function (k) {
				var v = attrs[k];
				if (v === null || v === undefined || v === false) return;
				if (k === 'class') {
					String(v).split(/\s+/).filter(Boolean).forEach(function (c) { el.classList.add(c); });
				} else if (k === 'style' && typeof v === 'object') {
					Object.keys(v).forEach(function (p) {
						if (p.indexOf('--') === 0) el.style.setProperty(p, v[p]);
						else el.style[p] = v[p];
					});
				} else if (k.indexOf('on') === 0 && typeof v === 'function') {
					el.addEventListener(k.slice(2).toLowerCase(), v);
				} else if (k === 'html') {
					return;
				} else if (k === 'text') {
					el.textContent = v;
				} else if (k === 'dataset') {
					Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
				} else if (v === true) {
					el.setAttribute(k, '');
				} else {
					el.setAttribute(k, v);
				}
			});
		}
		for (var i = start; i < arguments.length; i++) add(el, arguments[i]);
		return el;
	}
	function add(el, c) {
		if (c === null || c === undefined || c === false) return;
		if (Array.isArray(c)) return c.forEach(function (x) { add(el, x); });
		// Primitives always become text; only real DOM nodes are appended as-is.
		// Element.append() inserts strings as text nodes, never as HTML.
		el.append(c instanceof Node ? c : String(c));
	}
	Y.h = h;
	Y.clear = function (el) {
		while (el && el.firstChild) el.removeChild(el.firstChild);
		return el;
	};
	Y.$ = function (s, root) { return (root || document).querySelector(s); };
	Y.$$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

	/* Simgeler (Lucide tarzı, satır içi SVG). */
	var IC = {
		check: 'M20 6 9 17l-5-5',
		alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
		x: 'M18 6 6 18M6 6l12 12',
		plus: 'M12 5v14M5 12h14',
		search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm10 2-4.35-4.35',
		filter: 'M3 4h18l-7 8.5V19l-4 2v-8.5L3 4z',
		list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
		board: 'M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v13h-4z',
		calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
		bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
		home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
		user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
		users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
		flag: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
		tag: 'M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4zM7.5 8a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z',
		clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
		info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-5M12 8h.01',
		msg: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
		clip: 'm21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48',
		image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
		file: 'M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2zM14 2v6h6',
		dots: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
		chevD: 'm6 9 6 6 6-6',
		chevR: 'm9 18 6-6-6-6',
		chevL: 'm15 18-6-6 6-6',
		folder: 'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z',
		settings: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
		chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
		sparkle: 'M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0zM20 3v4M22 5h-4',
		trash: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
		edit: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
		link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
		eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
		eyeOff: 'M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20',
		menu: 'M4 6h16M4 12h16M4 18h16',
		sidebar: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18',
		sort: 'M3 6h18M7 12h10M10 18h4',
		group: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
		columns: 'M12 3v18M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
		send: 'm22 2-7 20-4-9-9-4zM22 2 11 13',
		star: 'm12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z',
		sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
		moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z',
		inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
		back: 'M19 12H5M12 19l-7-7 7-7',
		upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
		download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
		subtask: 'M6 3v12a3 3 0 0 0 3 3h9M14 14l4 4-4 4',
		key: 'M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4zM16.5 7.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z',
		copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
		archive: 'M21 8v13H3V8M1 3h22v5H1zM10 12h4',
		move: 'M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20',
		grip: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
		lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
		unlock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.7-1.5',
		msgPlus: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM12 7v6M9 10h6',
		bold: 'M6 12h9a4 4 0 0 1 0 8H6zM6 4h7a4 4 0 0 1 0 8H6z',
		italic: 'M19 4h-9M14 20H5M15 4 9 20',
		ul: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
		ol: 'M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1',
		checklist: 'm3 7 2 2 4-4M3 17l2 2 4-4M13 6h8M13 12h8M13 18h8',
		heading: 'M6 12h12M6 20V4M18 20V4',
		quote: 'M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1zM15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z',
		code: 'm16 18 6-6-6-6M8 6l-6 6 6 6',
		at: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8',
		underline: 'M6 4v6a6 6 0 0 0 12 0V4M4 20h16',
		strike: 'M16 4H9a3 3 0 0 0-2.83 4M14 12a4 4 0 0 1 0 8H6M4 12h16',
		table: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
		minus: 'M5 12h14',
		alignL: 'M21 6H3M15 12H3M17 18H3',
		alignC: 'M21 6H3M17 12H7M19 18H5',
		alignR: 'M21 6H3M21 12H9M21 18H7',
		undo: 'M3 7v6h6M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13',
		redo: 'M21 7v6h-6M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7',
		doc: 'M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2zM14 2v6h6M16 13H8M16 17H8M10 9H8',
		printer: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
		hash: 'M4 9h16M4 15h16M10 3 8 21M16 3l-2 18',
		external: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
		meeting: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15 16h2',
		gavel: 'm14 13-7.5 7.5a2.12 2.12 0 0 1-3-3L11 10M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8'
	};
	Y.icon = function (name, size, cls) {
		var ns = 'http://www.w3.org/2000/svg';
		var svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', size || 16);
		svg.setAttribute('height', size || 16);
		svg.setAttribute('fill', name === 'star-fill' ? 'currentColor' : 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '2');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		svg.setAttribute('aria-hidden', 'true');
		svg.setAttribute('class', 'flxg-ic' + (cls ? ' ' + cls : ''));
		var p = document.createElementNS(ns, 'path');
		p.setAttribute('d', IC[name === 'star-fill' ? 'star' : name] || IC.dots);
		svg.appendChild(p);
		return svg;
	};

	/* ---------------- Biçimlendirme ---------------- */
	var LOC = B.locale || 'tr-TR';
	Y.locale = LOC;
	var rtf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(LOC, { numeric: 'auto' }) : null;
	Y.ago = function (iso) {
		if (!iso) return '';
		var d = new Date(iso);
		var diff = (d.getTime() - Date.now()) / 1000;
		var a = Math.abs(diff);
		if (!rtf) return d.toLocaleString(LOC);
		if (a < 45) return t('az önce');
		if (a < 3600) return rtf.format(Math.round(diff / 60), 'minute');
		if (a < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
		if (a < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day');
		return d.toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
	};
	Y.fullTime = function (iso) {
		return iso ? new Date(iso).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' }) : '';
	};

	/* ---------------- İskelet (skeleton) yükleme: içeriğin şekli ---------------- */
	function sk(w, hgt, extra) { return h('span.cn-skeleton' + (extra || ''), { 'aria-hidden': 'true', style: { width: w, height: (hgt || 12) + 'px' } }); }
	Y.sk = sk;
	/** Satır listesi. */
	Y.skeleton = function (rows) {
		var box = h('.flxg-skel', { 'aria-busy': 'true', 'aria-label': t('Yükleniyor') });
		for (var i = 0; i < (rows || 8); i++) box.appendChild(h('.flxg-skel-line', sk('16px', 16, '.is-round'), sk((35 + (i * 23) % 40) + '%', 12), h('span.flxg-grow'), sk('24px', 24, '.is-round'), sk('64px', 12)));
		return box;
	};

	/* ---------------- Avatarlar ---------------- */
	Y.avatar = function (u, size) {
		size = size || 24;
		if (!u) return h('span.flxg-av.is-empty', { style: { width: size + 'px', height: size + 'px' } }, Y.icon('user', Math.round(size * 0.6)));
		var el = h('span.flxg-av', { title: u.name, style: { width: size + 'px', height: size + 'px', '--c': u.color, fontSize: Math.round(size * 0.42) + 'px' } }, u.initials);
		if (u.avatar) {
			var img = h('img', { src: u.avatar, alt: '', loading: 'lazy' });
			img.onerror = function () { img.remove(); };
			el.appendChild(img);
		}
		return el;
	};

	/** Tarayıcıda kullanıcıya özel küçük tercihler (localStorage; erişilemezse sessizce geçer). */
	Y.store = function (k, v) {
		try {
			if (v === undefined) return localStorage.getItem('flxg-' + k);
			if (v === null) localStorage.removeItem('flxg-' + k);
			else localStorage.setItem('flxg-' + k, v);
		} catch (e) { return null; }
		return null;
	};
	Y.storeJSON = function (k, v) {
		if (v === undefined) { try { return JSON.parse(Y.store(k) || 'null'); } catch (e) { return null; } }
		return Y.store(k, v === null ? null : JSON.stringify(v));
	};

	Y.debounce = function (fn, ms) {
		var tm = null;
		return function () {
			var args = arguments;
			var self = this;
			clearTimeout(tm);
			tm = setTimeout(function () { fn.apply(self, args); }, ms);
		};
	};
	Y.autosize = function (ta) {
		var fit = function () { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
		ta.addEventListener('input', fit);
		setTimeout(fit, 0);
		return fit;
	};
	Y.copy = function (text) {
		if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { Y.toast(t('Kopyalandı')); });
		var ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }, text);
		document.body.appendChild(ta);
		ta.select();
		try { document.execCommand('copy'); Y.toast(t('Kopyalandı')); } catch (e) { /* yok */ }
		ta.remove();
		return Promise.resolve();
	};
})();
