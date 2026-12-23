// The transparent header gets its ground as soon as the page scrolls.
const head = document.querySelector( '.flx-s-site-header.flx-look-clear' );
if ( head ) {
	const set = () => head.classList.toggle( 'is-stuck', window.scrollY > 8 );
	set();
	addEventListener( 'scroll', set, { passive: true } );
}
