/* Flux Donate 3.1.0 · order payment page: a name, and an e-mail or a phone number (only the fields
 * the order lacks are on the page). Checked before the form is sent, so
 * the card details stay on the page (WooCommerce turns the browser's own checks off on this form); the server checks
 * the same (FLXB_WC_Pay_Contact::save()). GPL v2 or later. */
(function () {
	'use strict';
	var T = window.FLXBPayContact, box = document.querySelector('.flxb-pc'), name = document.getElementById('flxb-pc-name'), phone = document.getElementById('flxb-pc-phone'), email = document.getElementById('flxb-pc-email');
	if (!T || !box) { return; }
	var kinds = Array.prototype.slice.call(box.querySelectorAll('input[name="flxb_pay_kind"]')), firm = box.querySelector('.flxb-pc__company');
	var company = document.getElementById('flxb-pc-company'), taxNo = document.getElementById('flxb-pc-tax-no'), taxOffice = document.getElementById('flxb-pc-tax-office');
	var optional = '1' === box.getAttribute('data-optional'), all = [name, phone, email, company, taxNo, taxOffice].filter(Boolean);
	var tried = false;

	function show(i, msg) {
		var w = i.closest('.flx-fld'), m = w && w.querySelector('.flx-fld__msg');
		if (!m) { return; }
		w.classList.toggle('is-error', !!msg);
		i.setAttribute('aria-invalid', msg ? 'true' : 'false');
		m.textContent = msg; m.hidden = !msg;
	}
	function isFirm() { return kinds.some(function (k) { return k.checked && 'company' === k.value; }); }
	/* 3.2.0: 10 digits (company) or 11 (a sole trader's ID number) with the check digits, as FLXB_WC_Pay_Contact::tax_no_ok(). */
	function taxOk(v) {
		var d = v.replace(/\D+/g, '').split('').map(Number), i, t, s = 0;
		if (11 === d.length) {
			return 0 !== d[0] && (((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7])) % 10 + 10) % 10 === d[9] && d.slice(0, 10).reduce(function (a, b) { return a + b; }, 0) % 10 === d[10];
		}
		if (10 !== d.length) { return false; }
		for (i = 0; i < 9; i++) { t = (d[i] + 9 - i) % 10; s += t && 0 === (t * Math.pow(2, 9 - i)) % 9 ? 9 : (t * Math.pow(2, 9 - i)) % 9; }
		return (10 - s % 10) % 10 === d[9];
	}
	kinds.forEach(function (k) { k.addEventListener('change', function () { firm.hidden = !isFirm(); if (tried) { check(); } }); });
	if (firm) { firm.hidden = !isFirm(); }
	/* Marks the wrong fields and returns the first one (null = all right). */
	function check() {
		var p = phone ? phone.value.trim() : '', e = email ? email.value.trim() : '', none = !p && !e && !optional && !!email;
		var f = isFirm();
		var msgs = [
			[company, f && !company.value.trim() ? T.company : ''],
			[taxNo, f && !taxOk(taxNo.value) ? T.taxNo : ''],
			[taxOffice, f && !taxOffice.value.trim() && 11 !== taxNo.value.replace(/\D+/g, '').length ? T.taxOffice : ''],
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
