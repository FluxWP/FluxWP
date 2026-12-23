/* Kopyala butonları: .flx-copy sınıflı her paragrafın yanına buton ekler. IBAN'da boşluklar kopyalanmaz. */
(function () {
	document.querySelectorAll('.flx-copy').forEach(function (el) {
		var b = document.createElement('button');
		b.type = 'button';
		b.className = 'flx-copy-btn';
		b.textContent = flxT('copy', 'Kopyala');
		b.setAttribute('aria-label', flxT('copy', 'Kopyala') + ': ' + el.textContent.trim());
		b.addEventListener('click', function () {
			var text = el.textContent.trim();
			if (el.classList.contains('flx-copy--iban')) text = text.replace(/\s+/g, '');
			var done = function () {
				b.textContent = flxT('copied', 'Kopyalandı ✓');
				b.classList.add('is-done');
				setTimeout(function () { b.textContent = flxT('copy', 'Kopyala'); b.classList.remove('is-done'); }, 2000);
			};
			if (navigator.clipboard && window.isSecureContext) {
				navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
			} else { fallback(text); done(); }
		});
		el.insertAdjacentElement('afterend', b);
	});
	function fallback(text) {
		var t = document.createElement('textarea');
		t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
		document.body.appendChild(t); t.select();
		try { document.execCommand('copy'); } catch (e) {}
		document.body.removeChild(t);
	}
})();
