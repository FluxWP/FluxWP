// The print button is of use only with scripts.
for ( const button of document.querySelectorAll( '[data-flx-print]' ) ) {
	button.hidden = false;
	button.addEventListener( 'click', () => window.print() );
}
