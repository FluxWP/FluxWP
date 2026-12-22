// Pictures in large: a native dialog (focus stays inside, Escape closes, focus goes back to the picture).
for ( const box of document.querySelectorAll( '.flx-gal__show' ) ) {
	const links = [ ...box.parentElement.querySelectorAll( '[data-flx-large]' ) ];
	const img = new Image(), words = box.querySelector( 'p' );
	let now = 0;
	const show = ( i ) => {
		now = ( i + links.length ) % links.length;
		const a = links[ now ], small = a.querySelector( 'img' );
		img.src = a.href;
		box.prepend( img );
		img.width = a.dataset.w;
		img.height = a.dataset.h;
		img.alt = small ? small.alt : '';
		const caption = a.parentElement.querySelector( 'figcaption' );
		words.textContent = caption ? caption.textContent : '';
	};
	links.forEach( ( a, i ) => a.addEventListener( 'click', ( e ) => {
		if ( e.metaKey || e.ctrlKey || e.shiftKey ) return;
		e.preventDefault();
		show( i );
		box.showModal();
	} ) );
	if ( links.length < 2 ) box.querySelectorAll( '[data-go="1"],[data-go="-1"]' ).forEach( ( b ) => b.remove() );
	box.addEventListener( 'click', ( e ) => {
		const b = e.target.closest( '[data-go]' );
		if ( b && +b.dataset.go ) show( now + +b.dataset.go );
		else if ( b || e.target === box ) box.close();
	} );
	box.addEventListener( 'keydown', ( e ) => {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[ e.key ];
		if ( step ) show( now + ( 'rtl' === getComputedStyle( box ).direction ? -step : step ) );
	} );
	box.addEventListener( 'close', () => links[ now ].focus() );
}
