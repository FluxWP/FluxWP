/* Sonsuz kaydırma (Tema Ayarları › Liste sayfaları): sayfa numaralı Query Loop'larda sonraki sayfa,
   liste sonuna yaklaşınca arka planda çekilip eklenir. Numaralar HTML'de kalır (Google, JS kapalı). */
(function () {
	var b = document.body;
	if (!b || !b.classList.contains('flx-infinite') || !window.fetch || !window.DOMParser) return;
	document.querySelectorAll('.wp-block-query').forEach(function (q, qi) {
		var pag = q.querySelector('.wp-block-query-pagination');
		var list = q.querySelector('.wp-block-post-template');
		var nextA = pag && pag.querySelector('a.wp-block-query-pagination-next');
		if (!pag || !list || !nextA) return;
		var next = nextA.href, busy = false;
		q.classList.add('flx-inf');
		var foot = document.createElement('div');
		foot.className = 'flx-inf-foot';
		var btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'flx-inf-more';
		btn.textContent = flxT('more', 'Daha fazla göster');
		foot.appendChild(btn);
		pag.parentNode.insertBefore(foot, pag);
		function done() { foot.remove(); q.classList.add('flx-inf-done'); }
		function load() {
			if (busy || !next) return;
			busy = true;
			foot.classList.add('is-loading');
			btn.textContent = flxT('loading', 'Yükleniyor…');
			fetch(next, { credentials: 'same-origin' }).then(function (r) {
				if (!r.ok) throw new Error(r.status);
				return r.text();
			}).then(function (html) {
				var doc = new DOMParser().parseFromString(html, 'text/html');
				var qs = Array.prototype.filter.call(doc.querySelectorAll('.wp-block-query'), function (x) { return x.querySelector('.wp-block-query-pagination'); });
				var nq = qs.length > 1 ? qs[Math.min(qi, qs.length - 1)] : qs[0];
				var nl = nq && nq.querySelector('.wp-block-post-template');
				if (!nl) { next = ''; return; }
				Array.prototype.slice.call(nl.children).forEach(function (li) {
					li.classList.add('flx-inf-new');
					list.appendChild(document.importNode(li, true));
				});
				var na = nq.querySelector('a.wp-block-query-pagination-next');
				next = na ? na.href : '';
				var np = nq.querySelector('.wp-block-query-pagination');
				if (np) pag.innerHTML = np.innerHTML;
			}).catch(function () {
				io && io.disconnect();
				io = null;
			}).then(function () {
				busy = false;
				foot.classList.remove('is-loading');
				btn.textContent = flxT('more', 'Daha fazla göster');
				if (!next) done();
				else if (io) { io.unobserve(foot); io.observe(foot); }
			});
		}
		btn.addEventListener('click', load);
		var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
			if (es[0] && es[0].isIntersecting) load();
		}, { rootMargin: '0px 0px 600px 0px' }) : null;
		if (io) io.observe(foot);
	});
})();
