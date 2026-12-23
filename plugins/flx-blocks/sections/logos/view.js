// The row of logos moves by itself. Without this script, or when no movement is wanted, it scrolls by hand.
for ( const run of document.querySelectorAll( '.flx-logos__run' ) ) {
	const view = run.firstElementChild, list = view.firstElementChild, stop = run.querySelector( '.flx-logos__stop' );
	if ( matchMedia( '(prefers-reduced-motion:reduce)' ).matches || list.scrollWidth < view.clientWidth ) {
		continue;
	}
	const copy = list.cloneNode( true );
	copy.inert = true;
	copy.setAttribute( 'aria-hidden', 'true' );
	view.append( copy );
	view.classList.add( 'is-moving' );
	view.scrollLeft = 0;
	const way = ( list.offsetWidth + parseFloat( getComputedStyle( view ).columnGap ) ) * ( 'rtl' === getComputedStyle( view ).direction ? 1 : -1 );
	const moves = [ list, copy ].map( ( ul ) => ul.animate( [ { transform: 'none' }, { transform: `translateX(${ way }px)` } ], { duration: 5000 * list.children.length, iterations: Infinity } ) );
	const set = () => moves.forEach( ( m ) => ( run.matches( ':hover,:focus-within' ) || stop.control.checked ? m.pause() : m.play() ) );
	stop.hidden = false;
	for ( const e of [ 'pointerenter', 'pointerleave', 'focusin', 'focusout', 'change' ] ) {
		run.addEventListener( e, () => setTimeout( set ) );
	}
}
