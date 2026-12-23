/* Arama penceresi. main.js ilk ihtiyaçta yükler; stili parts/search.css. */
window.flxSearch = (function () {
	var dlg;
	function build(btn) {
		var form = btn.closest('form') || btn.closest('.wp-block-search');
		var action = (form.getAttribute && form.getAttribute('action')) || '/';
		dlg = document.createElement('dialog');
		dlg.className = 'flx-search-modal';
		dlg.setAttribute('aria-label', flxT('searchSite', 'Sitede ara'));
		dlg.innerHTML =
			'<div class="flx-search-modal__inner">' +
			'<button type="button" class="flx-search-modal__close" aria-label="' + flxT('close', 'Kapat') + '"></button>' +
			'<p class="flx-search-modal__title">' + flxT('searchTitle', 'Ne aramıştınız?') + '</p>' +
			'<form role="search" method="get" action="' + action + '" class="flx-search-modal__form">' +
			'<label class="screen-reader-text" for="flx-modal-s">' + flxT('search', 'Ara') + '</label>' +
			'<input id="flx-modal-s" type="search" name="s" placeholder="' + flxT('searchPh', 'Ara…') + '" autocomplete="off" required>' +
			'<button type="submit">' + flxT('search', 'Ara') + '</button></form>' +
			(flxT('chips', []).length ? '<div class="flx-search-modal__chips"><span>' + flxT('popular', 'Popüler:') + '</span>' +
			flxT('chips', []).map(function (t) {
				return '<a href="' + action + (action.indexOf('?') > -1 ? '&' : '?') + 's=' + encodeURIComponent(t) + '">' + t + '</a>';
			}).join('') +
			'</div>' : '') + '</div>';
		document.body.appendChild(dlg);
		function close() { dlg.close ? dlg.close() : dlg.removeAttribute('open'); }
		dlg.addEventListener('close', function () { document.documentElement.classList.remove('flx-modal-open'); btn.focus(); });
		dlg.querySelector('.flx-search-modal__close').addEventListener('click', close);
		dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
	}
	return function (btn) {
		if (!dlg) build(btn);
		if (dlg.hasAttribute('open')) return;
		if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
		document.documentElement.classList.add('flx-modal-open');
		setTimeout(function () { dlg.querySelector('input').focus(); }, 30);
	};
})();
