/* Kaydırma animasyonları: ekranın altında kalan başlık, kart ve görseller görünür alana girince belirir.
   İlk ekrandakiler hiç gizlenmez (titreme olmaz); "hareketi azalt" açıksa çalışmaz. */
(function () {
	var b = document.body;
	if (!b || !b.classList.contains('flx-anim') || !('IntersectionObserver' in window)) return;
	if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	var main = document.querySelector('main') || b;
	var sel = [
		'h1.wp-block-heading', 'h2.wp-block-heading', 'h3.wp-block-heading', '.wp-block-post-title',
		'.flx-card', '.wp-block-post', '.wp-block-column', '.wp-block-image', '.wp-block-media-text',
		'.wp-block-quote', '.wp-block-buttons', '.wp-block-embed', '.flx-player', '.flxs-ev-card',
		'.flxs-ev-section__head', '.flx-stats .wp-block-group', '.wp-block-group.is-style-flx-card'
	].join(',');
	var skip = '.flx-slider, .swiper, .flx-header-part, header, footer, .flx-band, .flx-search-modal, .woocommerce, .wc-block-components-sidebar-layout';
	var vh = window.innerHeight || 800;
	var list = [];
	main.querySelectorAll(sel).forEach(function (el) {
		if (el.closest(skip)) return;
		for (var p = el.parentElement; p && p !== main; p = p.parentElement) {
			if (p.classList.contains('flx-rv')) return;
		}
		if (el.getBoundingClientRect().top < vh * 0.92) return;
		el.classList.add('flx-rv');
		var sibs = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains('flx-rv'); }) : [];
		var i = sibs.indexOf(el);
		if (i > 0) el.style.transitionDelay = (Math.min(i, 5) * 90) + 'ms';
		list.push(el);
	});
	if (!list.length) return;
	var io = new IntersectionObserver(function (ents) {
		ents.forEach(function (en) {
			if (!en.isIntersecting) return;
			en.target.classList.add('flx-rv-in');
			io.unobserve(en.target);
			var t = en.target;
			setTimeout(function () { t.classList.remove('flx-rv', 'flx-rv-in'); t.style.transitionDelay = ''; }, 1400);
		});
	}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
	list.forEach(function (el) { io.observe(el); });
})();
