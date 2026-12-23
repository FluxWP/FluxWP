/* Hesabım: Giriş Yap / Kayıt Ol sekmeleri, Google ile giriş butonu formun altında. */
(function () {
	var H = window.flxHesap || {};
	var box = document.getElementById('customer_login');
	if (box && box.querySelector('.u-column2')) {
		var tabs = document.createElement('div');
		tabs.className = 'flx-auth-tabs';
		tabs.setAttribute('role', 'tablist');
		var mk = function (lbl, reg) {
			var b = document.createElement('button');
			b.type = 'button';
			b.setAttribute('role', 'tab');
			b.textContent = lbl;
			b.addEventListener('click', function () { set(reg); });
			tabs.appendChild(b);
			return b;
		};
		var bL = mk(H.tabLogin || 'Giriş Yap', false), bR = mk(H.tabReg || 'Kayıt Ol', true);
		var set = function (reg) {
			box.classList.toggle('is-register', reg);
			bL.setAttribute('aria-selected', reg ? 'false' : 'true');
			bR.setAttribute('aria-selected', reg ? 'true' : 'false');
		};
		box.parentNode.insertBefore(tabs, box);
		box.classList.add('flx-tabbed');
		var regEmail = box.querySelector('#reg_email');
		set(location.hash === '#kayit' || /[?&]action=register/.test(location.search) || !!(regEmail && regEmail.value));
	}
	/* Sosyal giriş butonlarını (Site Kit "Sign in with Google" vb.) formun en altına "veya" ayracıyla taşı. */
	var sel = '[class*="sign-in-with-google"],[class*="googlesitekit-sign-in"],.nsl-container,.wc-social-login,[class*="google-login"],[class*="login-with-google"]';
	document.querySelectorAll('form.woocommerce-form-login, form.woocommerce-form-register').forEach(function (form) {
		var items = Array.prototype.filter.call(form.querySelectorAll(sel), function (el) { return !el.parentElement.closest(sel); });
		if (!items.length) return;
		var wrap = document.createElement('div');
		wrap.className = 'flx-social-login';
		// Giriş penceresi kart düzeninde: Google üstte, altında "veya e-posta ile" ayracı.
		var top = !!H.authGoogleTop && document.body.classList.contains('flx-auth-frame');
		var or = '<div class="flx-or"><span>' + (top ? (H.orEmail || 'veya e-posta ile') : (H.or || 'veya')) + '</span></div>';
		if (!top) wrap.innerHTML = or;
		items.forEach(function (el) { wrap.appendChild(el); });
		if (top) { wrap.classList.add('is-top'); wrap.insertAdjacentHTML('beforeend', or); form.insertBefore(wrap, form.firstChild); }
		else form.appendChild(wrap);
	});
})();

/* Google ile giriş sürerken bilgi + İptal: Google penceresi açıkken "hesabınızı seçin", Site Kit girişi sunucuya
   gönderince "giriş yapılıyor / hesap oluşturuluyor"; 25 sn'de sonuç gelmezse "uzun sürüyor". İptal isteği durdurur. */
(function () {
	var W = (window.flxHesap || {}).gWait;
	if (!W || !document.querySelector('.flx-social-login')) return;
	var box, msg, slowT, ctl, busy = false;
	var isAuth = function (u) { return /googlesitekit_auth/.test(String(u || '')); };
	function hide() {
		clearTimeout(slowT);
		busy = false;
		if (box) box.hidden = true;
	}
	function show(text) {
		if (!box) {
			box = document.createElement('div');
			box.className = 'flx-gwait';
			box.setAttribute('role', 'status');
			box.innerHTML = '<div class="flx-gwait__card"><span class="flx-gwait__dots" aria-hidden="true"><i></i><i></i><i></i></span><p class="flx-gwait__msg"></p><button type="button" class="flx-gwait__cancel"></button></div>';
			msg = box.querySelector('.flx-gwait__msg');
			var b = box.querySelector('.flx-gwait__cancel');
			b.textContent = W.cancel;
			b.addEventListener('click', function () {
				if (busy) { try { if (ctl) ctl.abort(); window.stop(); } catch (e) {} }
				hide();
			});
			(document.querySelector('.flx-auth-frame__main') || document.body).appendChild(box); // Pencerede yalnız __main görünür.
		}
		msg.textContent = text;
		box.hidden = false;
	}
	function started() {
		busy = true;
		show(W.auth);
		clearTimeout(slowT);
		slowT = setTimeout(function () { if (busy) msg.textContent = W.slow; }, 25000);
	}
	// Site Kit girişi fetch ya da form ile gönderir: ikisini de yakala.
	if (window.fetch) {
		var f = window.fetch;
		window.fetch = function (u, o) {
			if (isAuth(u && u.url ? u.url : u)) {
				started();
				ctl = window.AbortController ? new AbortController() : null;
				if (ctl) { o = Object.assign({}, o || {}, { signal: ctl.signal }); }
				return f.call(this, u, o).catch(function (e) { hide(); throw e; });
			}
			return f.apply(this, arguments);
		};
	}
	var sub = HTMLFormElement.prototype.submit;
	HTMLFormElement.prototype.submit = function () {
		if (isAuth(this.action)) started();
		return sub.apply(this, arguments);
	};
	document.addEventListener('submit', function (e) { if (isAuth(e.target.action)) started(); }, true);
	// Google butonu (accounts.google.com iframe'i) tıklanınca odak ona geçer: açılan pencere için bilgi göster.
	window.addEventListener('blur', function () {
		setTimeout(function () {
			var a = document.activeElement;
			if (!busy && a && a.tagName === 'IFRAME' && a.closest('.flx-social-login')) show(W.popup);
		}, 0);
	});
	window.addEventListener('focus', function () {
		setTimeout(function () { if (!busy) hide(); }, 1500); // Google penceresi seçim yapılmadan kapandı.
	});
	window.addEventListener('pageshow', hide);
})();
