// A long announcement takes several lines: the sticky header leaves exactly the bar behind.
const bar = document.querySelector( '.flx-header-part .flx-s-topbar' );
if ( bar ) {
	new ResizeObserver( () => document.documentElement.style.setProperty( '--flx-tb-h', bar.offsetHeight + 'px' ) ).observe( bar );
}
