/* Flux Donate 3.1.0 · order payment page: a name, and an e-mail or a phone number (only the fields
 * the order lacks are on the page). Checked before the form is sent, so
 * the card details stay on the page (WooCommerce turns the browser's own checks off on this form); the server checks
 * the same (FLXB_WC_Pay_Contact::save()). GPL v2 or later. */
(function () {
	'use strict';
	var T = window.FLXBPayContact, box = document.querySelector('.flxb-pc'), name = document.getElementById('flxb-pc-name'), phone = document.getElementById('flxb-pc-phone'), email = document.getElementById('flxb-pc-email');
	if (!T || !box) { return; }
	var optional = '1' === box.getAttribute('data-optional'), all = [name, phone, email].filter(Boolean);
	var tried = false;

	function show(i, msg) {
		var w = i.closest('.flx-fld'), m = w && w.querySelector('.flx-fld__msg');
		if (!m) { return; }
		w.classList.toggle('is-error', !!msg);
		i.setAttribute('aria-invalid', msg ? 'true' : 'false');
		m.textContent = msg; m.hidden = !msg;
	}
	/* Marks the wrong fields and returns the first one (null = all right). */
	function check() {
		var p = phone ? phone.value.trim() : '', e = email ? email.value.trim() : '', none = !p && !e && !optional && !!email;
		var msgs = [
			[name, name && !name.value.trim() ? T.name : ''],
			[phone, p && p.replace(/\D+/g, '').length < 10 ? T.phone : (none ? T.need : '')],
			[email, e && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? T.email : (none && !phone ? T.need : '')]
		].filter(function (x) { return x[0]; });
		msgs.forEach(function (x) { show(x[0], x[1]); });
		return (msgs.find(function (x) { return x[1]; }) || [null])[0];
	}
	all.forEach(function (i) { i.addEventListener('input', function () { if (tried) { check(); } }); });
	/* On the document, while the event goes down: before the scripts of WooCommerce and the payment method. */
	document.addEventListener('submit', function (ev) {
		if (!ev.target || 'order_review' !== ev.target.id) { return; }
		tried = true;
		var bad = check();
		if (!bad) { return; }
		ev.preventDefault();
		ev.stopImmediatePropagation();
		bad.focus({ preventScroll: true });
		bad.closest('.flx-fld').scrollIntoView({ behavior: 'smooth', block: 'center' });
	}, true);
}());
