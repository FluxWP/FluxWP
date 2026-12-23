// The slides are a row that scrolls and snaps: they work by touch and without scripts. This adds the
// buttons, the arrow keys and, when asked for, changing by itself with a pause.
for ( const root of document.querySelectorAll( '[data-flx-slides]' ) ) {
	const track = root.firstElementChild;
	const slides = [ ...track.children ];
	const bar = root.querySelector( '.flx-slides__bar' );
	if ( ! bar ) {
		continue;
	}
	const calm = matchMedia( '(prefers-reduced-motion:reduce)' ).matches;
	const pause = bar.querySelector( '[data-do=pause]' );
	const place = bar.querySelector( '.flx-slides__at' );
	const side = getComputedStyle( root ).direction === 'rtl' ? -1 : 1;
	let now = 0;
	let timer;

	const show = ( n ) => {
		now = n;
		place.firstElementChild.textContent = n + 1;
		root.classList.toggle( 'is-over', slides[ n ].classList.contains( 'flx-over' ) );
		// What is not on the screen is not reached with the keyboard either.
		slides.forEach( ( slide, i ) => ( slide.inert = i !== n ) );
	};
	const go = ( n ) => track.scrollTo( { left: side * ( ( n + slides.length ) % slides.length ) * track.clientWidth, behavior: calm ? 'auto' : 'smooth' } );
	const run = ( on ) => {
		clearInterval( timer );
		timer = on && setInterval( () => document.hidden || track.matches( ':hover,:focus-within' ) || go( now + 1 ), 7000 );
		if ( pause ) {
			pause.classList.toggle( 'is-off', ! on );
			pause.setAttribute( 'aria-label', on ? pause.dataset.pause : pause.dataset.play );
		}
		place.setAttribute( 'aria-live', on ? 'off' : 'polite' );
	};

	const eye = new IntersectionObserver( ( seen ) => seen.forEach( ( x ) => x.isIntersecting && show( slides.indexOf( x.target ) ) ), { root: track, threshold: 0.6 } );
	slides.forEach( ( slide ) => eye.observe( slide ) );
	bar.addEventListener( 'click', ( e ) => {
		const what = e.target.closest( 'button' )?.dataset.do;
		if ( what === 'pause' ) {
			run( ! timer );
		} else if ( what ) {
			run( false );
			go( now + Number( what ) );
		}
	} );
	root.addEventListener( 'keydown', ( e ) => {
		const step = { ArrowRight: side, ArrowLeft: -side }[ e.key ];
		if ( step ) {
			e.preventDefault();
			run( false );
			go( now + step );
		}
	} );
	track.addEventListener( 'pointerdown', () => run( false ) );
	addEventListener( 'resize', () => track.scrollTo( { left: side * now * track.clientWidth } ) );
	show( 0 );
	bar.hidden = false;
	run( root.dataset.flxSlides === 'auto' && ! calm );
}
