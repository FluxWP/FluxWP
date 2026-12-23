/* Çeviriler: functions'tan window.flxI18n ile gelir (bkz. inc/dil.php). */
var flxT = (function (d) {
	return function (k, f) { return (d && d[k]) || f; };
})(window.flxI18n);

/* Sonradan açılan pencereler (arama, giriş, çerez, mini sepet): stili sayfada kapalı durur, betiği hiç yüklenmez.
   İlk etkileşimde boş zamanda stiller açılır; pencere, stili ve betiği hazır olunca açılır (biçimsiz görünmez). */
var flxLater = (function () {
	var J = window.flxJs || {}, js = {}, css = {};
	function link(n) { return document.querySelector('link[data-flx-css="' + n + '"]'); }
	/* Stil yoksa (sayfada zaten açık ya da başka eklenti kendi kopyasını basıyor) hemen hazır sayılır. */
	function style(n) {
		return css[n] || (css[n] = new Promise(function (ok) {
			var l = link(n);
			if (!l) return ok();
			l.addEventListener('load', ok);
			l.addEventListener('error', ok);
			l.media = 'all';
			l.disabled = false;
		}).then(function () { style[n] = 1; }));
	}
	function script(n) {
		return js[n] || (js[n] = new Promise(function (ok, no) {
			if (!J[n]) return no();
			var s = document.createElement('script');
			s.src = J[n];
			s.onload = ok;
			s.onerror = function () { js[n] = 0; no(); };
			document.head.appendChild(s);
		}));
	}
	var once = function () {
		types.forEach(function (t) { removeEventListener(t, once, true); });
		(window.requestIdleCallback || setTimeout)(function () {
			document.querySelectorAll('link[data-flx-css]').forEach(function (l) { style(l.getAttribute('data-flx-css')); });
		});
	};
	var types = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'scroll'];
	types.forEach(function (t) { addEventListener(t, once, { passive: true, capture: true }); });
	return { style: style, script: script, ready: function (n) { return !link(n) || style[n]; } };
})();

/* Niyet (üstüne gelme, dokunma, odak): pencere önceden hazırlanır. */
function flxIntent(fn) {
	['pointerover', 'touchstart', 'focusin'].forEach(function (t) {
		document.addEventListener(t, function (e) { if (e.target.closest) fn(e.target); }, { passive: true, capture: true });
	});
}

/* Arama penceresi: header'daki arama simgesi (search.js pencereyi kurar). */
(function () {
	var btn = document.querySelector('.flx-header .wp-block-search .wp-block-search__button');
	if (!btn) return;
	var get = function () { return Promise.all([flxLater.script('search'), flxLater.style('search')]); };
	flxIntent(function (t) { if (btn.contains(t)) get().catch(function () {}); });
	btn.addEventListener('click', function (e) {
		e.preventDefault(); e.stopImmediatePropagation();
		get().then(function () { window.flxSearch(btn); }, function () { location.href = ((btn.closest('form') || {}).action || '/') + '?s='; });
	}, true);
})();

/* Giriş penceresi: "Giriş yap" / Hesabım bağlantıları (auth.js pencereyi kurar). Betik gelmezse bağlantı normal açılır. */
(function () {
	var A = (window.flxHesap || {}).auth;
	if (!A || !A.url || window.top !== window) return;
	var trim = function (p) { return (p || '').replace(/\/+$/, ''); };
	/* Giriş / hesap bağlantısı mı? Dil öneki olsa da (/tr/my-account); son kararı ve adresi auth.js verir. */
	var is = function (a) {
		if (!a || a.closest('.flx-auth-modal') || a.origin !== location.origin || a.target === '_blank' || a.hasAttribute('download')) return false;
		var p = trim(a.pathname), P = trim(A.path), act = (/[?&]action=(\w*)/.exec(a.search) || [])[1];
		return a.hasAttribute('data-flx-auth') || (!!P && p.slice(-P.length) === P) || (!!A.login && p === trim(A.login) && (!act || act === 'login' || act === 'register'));
	};
	var run = function (a, fn) { return Promise.all([flxLater.script('auth'), flxLater.style('auth')]).then(function () { window.flxAuth[fn](a); }); };
	document.addEventListener('click', function (e) {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		var a = e.target.closest && e.target.closest('a[href]');
		if (!is(a)) return;
		e.preventDefault();
		var c = a.closest('.is-menu-open') && document.querySelector('.is-menu-open .wp-block-navigation__responsive-container-close');
		if (c) c.click();
		run(a, 'open').catch(function () { location.href = a.href; });
	}, true);
	flxIntent(function (t) { var a = t.closest('a[href]'); if (is(a)) run(a, 'load').catch(function () {}); });
})();

/* Mini sepet: çekmecenin stili gelmeden açılmasın. */
(function () {
	var sel = '.wc-block-mini-cart__button';
	flxIntent(function (t) { if (t.closest(sel)) flxLater.style('cart'); });
	document.addEventListener('click', function (e) {
		var b = e.target.closest && e.target.closest(sel);
		if (!b || flxLater.ready('cart')) return;
		e.preventDefault(); e.stopImmediatePropagation();
		flxLater.style('cart').then(function () { b.click(); });
	}, true);
	document.body.addEventListener('wc-blocks_added_to_cart', function () { flxLater.style('cart'); });
})();

/* Mini sepet çekmecesi kapalıyken (aria-hidden="true") odaklanamasın: inert, aria-hidden ile eşitlenir. */
(function () {
	if (!('MutationObserver' in window)) return;
	var sync = function (d) {
		var hidden = d.getAttribute('aria-hidden') === 'true';
		if (hidden !== d.hasAttribute('inert')) d.toggleAttribute('inert', hidden);
	};
	var seen = new WeakSet();
	var watch = function () {
		document.querySelectorAll('.wc-block-mini-cart__drawer').forEach(function (d) {
			sync(d);
			if (seen.has(d)) return;
			seen.add(d);
			new MutationObserver(function () { sync(d); }).observe(d, { attributes: true, attributeFilter: ['aria-hidden'] });
		});
	};
	watch();
	new MutationObserver(function (m) {
		for (var i = 0; i < m.length; i++) if (m[i].addedNodes.length) { watch(); return; }
	}).observe(document.body, { childList: true, subtree: true });
})();

/* Mobil menü butonlarında sepet sayısı: header'daki mini sepet rozetinden (sayfa önbelleğinden bağımsız). */
(function () {
	function sync() {
		var badge = document.querySelector('.flx-hs .wc-block-mini-cart__badge');
		var n = badge ? parseInt(badge.textContent, 10) || 0 : 0;
		document.querySelectorAll('.flx-mnav-count').forEach(function (b) {
			b.textContent = n;
			b.hidden = n < 1;
		});
	}
	document.addEventListener('click', function (e) {
		if (e.target.closest && e.target.closest('.wp-block-navigation__responsive-container-open')) sync();
	});
	document.body.addEventListener('wc-blocks_added_to_cart', sync);
	sync();
})();

/* Mobil menü: alt başlıklı öğeler akordeon gibi açılıp kapanır (açılır menü gibi).
   Açık panelde üst başlığa basınca sayfaya gitmez, altındakiler açılır; masaüstünde normal link. */
(function () {
	document.addEventListener('click', function (e) {
		var a = e.target.closest('.is-menu-open .wp-block-navigation-item.has-child > .wp-block-navigation-item__content, .is-menu-open .wp-block-navigation-item.has-child > .wp-block-navigation-submenu__toggle');
		if (!a) {
			return;
		}
		e.preventDefault();
		e.stopPropagation();
		var li = a.parentElement, open = !li.classList.contains('flx-open');
		li.parentElement.querySelectorAll(':scope > .flx-open').forEach(function (o) {
			if (o !== li) {
				o.classList.remove('flx-open');
				o.firstElementChild.setAttribute('aria-expanded', 'false');
			}
		});
		li.classList.toggle('flx-open', open);
		a.setAttribute('aria-expanded', open ? 'true' : 'false');
	}, true);
})();

/* Masaüstü menü: alt çizgi hover'daki öğeye kayar, çıkınca aktif öğeye döner (öğe yoksa kaybolur).
   JS yoksa ya da mobil menüde öğe başına ::after çizgisi kalır. prefers-reduced-motion CSS'te geçişi kapatır. */
(function () {
	function init(ul) {
		if (ul.querySelector(':scope > .flx-nav-ind')) {
			return;
		}
		var ind = document.createElement('li');
		ind.className = 'flx-nav-ind';
		ind.setAttribute('aria-hidden', 'true');
		ul.appendChild(ind);
		ul.classList.add('flx-nav-slide');
		var placed = false;
		function items() {
			return ul.querySelectorAll(':scope > .wp-block-navigation-item');
		}
		function current() {
			var c = ul.querySelector(':scope > .current-menu-item, :scope > .current-menu-ancestor, :scope > .current_page_item');
			return c || ul.querySelector(':scope > .wp-block-navigation-item > [aria-current="page"]');
		}
		function show(li) {
			if (!li) {
				ind.style.opacity = '0';
				return;
			}
			var a = li.classList.contains('wp-block-navigation-item') ? li : li.closest('.wp-block-navigation-item');
			var link = a.querySelector(':scope > .wp-block-navigation-item__content') || a;
			var r = link.getBoundingClientRect(), u = ul.getBoundingClientRect();
			if (!r.width) {
				return;
			}
			if (!placed) {
				ind.style.transition = 'none';
			}
			ind.style.width = r.width + 'px';
			ind.style.transform = 'translate(' + Math.round(r.left - u.left) + 'px,' + Math.round(r.bottom - u.top) + 'px)';
			ind.style.opacity = '1';
			if (!placed) {
				void ind.offsetWidth;
				ind.style.transition = '';
				placed = true;
			}
		}
		function rest() {
			show(current());
		}
		items().forEach(function (li) {
			li.addEventListener('mouseenter', function () { show(li); });
			li.addEventListener('focusin', function () { show(li); });
		});
		ul.addEventListener('mouseleave', rest);
		ul.addEventListener('focusout', function (e) {
			if (!ul.contains(e.relatedTarget)) {
				rest();
			}
		});
		window.addEventListener('resize', function () { rest(); });
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(rest);
		}
		rest();
	}
	function boot() {
		document.querySelectorAll('.flx-header .wp-block-navigation__responsive-container:not(.is-menu-open) .wp-block-navigation__container').forEach(function (ul) {
			if (window.matchMedia('(min-width:601px)').matches) {
				init(ul);
			}
		});
	}
	boot(); // Betik defer: sayfa hazır.
})();

/* Kısa sayfalarda footer ekranın altında kalsın: ana alan min-height'ı header yüksekliğini --flx-header-h'dan alır. */
(function () {
	var h = document.querySelector('.flx-header-part');
	if (!h) return;
	var set = function () { document.documentElement.style.setProperty('--flx-header-h', h.offsetHeight + 'px'); };
	set();
	if (window.ResizeObserver) new ResizeObserver(set).observe(h);
	else window.addEventListener('resize', set);
})();
