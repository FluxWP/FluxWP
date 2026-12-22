// Buttons for the quotes that scroll sideways. Scrolling, swiping and the keyboard work without this too.
for ( const nav of document.querySelectorAll( '.flx-qt__nav' ) ) {
	const view = nav.previousElementSibling, items = view.querySelectorAll( 'li' ), n = nav.querySelector( 'b' );
	const at = () => Math.round( Math.abs( view.scrollLeft ) / view.clientWidth );
	nav.hidden = false;
	nav.addEventListener( 'click', ( e ) => {
		const b = e.target.closest( '[data-go]' );
		if ( ! b ) return;
		const to = ( at() + +b.dataset.go + items.length ) % items.length;
		view.scrollTo( { left: to * view.clientWidth * ( 'rtl' === getComputedStyle( view ).direction ? -1 : 1 ) } );
	} );
	let wait;
	view.addEventListener( 'scroll', () => {
		clearTimeout( wait );
		wait = setTimeout( () => { n.textContent = at() + 1; }, 120 );
	}, { passive: true } );
}
