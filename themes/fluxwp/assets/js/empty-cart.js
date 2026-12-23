/* Bağış modunda boş sepet: "Mağazaya geri dön" → "Bağışlar Sayfasına dön" (bağış sayfası). Mini sepet sonradan çizildiği için izlenir. */
(function () {
	var H = window.flxHesap || {};
	if (!H.donateUrl || !H.backToDon) return;
	var fix = function (root) {
		(root || document).querySelectorAll('.wp-block-woocommerce-mini-cart-shopping-button-block a, a.wc-block-mini-cart__shopping-button, .wc-block-cart__empty-cart__title ~ * a.wp-block-button__link[href*="/shop"], a.button.wc-backward').forEach(function (a) {
			if (a.dataset.flxFixed) return;
			a.dataset.flxFixed = '1';
			a.href = H.donateUrl;
			var t = a.querySelector('.wc-block-components-button__text') || a;
			t.textContent = H.backToDon || 'Bağışlar Sayfasına dön';
		});
	};
	fix();
	if ('MutationObserver' in window) {
		var q = false;
		new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; fix(); }); }).observe(document.body, { childList: true, subtree: true });
	}
})();
