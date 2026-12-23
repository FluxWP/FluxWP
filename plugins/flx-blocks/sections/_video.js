// Videos and maps of other sites load after a click: until then nothing is sent to them.
document.addEventListener( 'click', ( e ) => {
	const link = e.target.closest?.( '[data-flx-video]' );
	if ( ! link || e.metaKey || e.ctrlKey || e.shiftKey ) {
		return;
	}
	e.preventDefault();
	const frame = document.createElement( 'iframe' );
	frame.src = link.dataset.flxVideo;
	frame.title = link.dataset.title || link.getAttribute( 'aria-label' ) || link.textContent.trim();
	frame.allow = 'autoplay; fullscreen; picture-in-picture';
	frame.allowFullscreen = true;
	frame.referrerPolicy = 'strict-origin-when-cross-origin';
	const box = link.closest( '.flx-vid' ) || link;
	const next = document.createElement( 'div' );
	next.className = box.className;
	next.append( frame );
	box.replaceWith( next );
	frame.focus();
} );
