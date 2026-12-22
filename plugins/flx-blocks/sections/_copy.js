// Copy buttons: <button data-flx-copy="…" data-flx-done="Copied">. Without scripts CSS hides them.
document.addEventListener( 'click', async ( e ) => {
	const button = e.target.closest?.( '[data-flx-copy]' );
	if ( ! button ) {
		return;
	}
	const text = button.dataset.flxCopy;
	try {
		await navigator.clipboard.writeText( text );
	} catch {
		// Without https there is no clipboard: the old way.
		const box = document.createElement( 'textarea' );
		box.value = text;
		box.style.cssText = 'position:fixed;opacity:0';
		button.after( box );
		box.select();
		const done = document.execCommand( 'copy' );
		box.remove();
		button.focus();
		if ( ! done ) {
			return;
		}
	}
	const word = button.querySelector( '[aria-live]' );
	button.dataset.word ??= word.textContent;
	word.textContent = button.dataset.flxDone;
	clearTimeout( button.flxTimer );
	button.flxTimer = setTimeout( () => ( word.textContent = button.dataset.word ), 2500 );
} );
