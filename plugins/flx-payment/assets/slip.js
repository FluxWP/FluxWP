/* Receipt box (FLXPAY_Slip_Box): send, copy, add and remove the official document. The server answers with the box drawn again. */
( function () {
	document.addEventListener( 'click', function ( e ) {
		var b = e.target.closest && e.target.closest( '[data-flxpay-slip]' );
		var box = b && b.closest( '.flxpay-slipbox' );
		if ( ! box ) {
			return;
		}
		e.preventDefault();
		var act = b.getAttribute( 'data-flxpay-slip' );
		var say = function ( text, bad ) {
			var p = box.querySelector( '.flxpay-slipbox__say' );
			p.textContent = text;
			p.style.color = bad ? '#b32d2e' : '';
		};
		var call = function ( path, options ) {
			box.setAttribute( 'aria-busy', 'true' );
			box.querySelectorAll( 'button' ).forEach( function ( x ) {
				x.disabled = true;
			} );
			options.path = '/flxpay/v1/slips/' + box.getAttribute( 'data-id' ) + path;
			window.wp.apiFetch( options ).then(
				function ( r ) {
					box.insertAdjacentHTML( 'afterend', r.html );
					box.remove();
				},
				function ( err ) {
					box.removeAttribute( 'aria-busy' );
					box.querySelectorAll( 'button' ).forEach( function ( x ) {
						x.disabled = false;
					} );
					say( ( err && err.message ) || box.getAttribute( 'data-failed' ), true );
				}
			);
		};
		if ( 'copy' === act ) {
			var url = b.getAttribute( 'data-url' );
			( navigator.clipboard ? navigator.clipboard.writeText( url ) : Promise.reject() ).then(
				function () {
					say( b.getAttribute( 'data-done' ) );
				},
				function () {
					say( url );
				}
			);
		} else if ( 'send' === act || 'send-doc' === act ) {
			call( '/send', { method: 'POST', data: { kind: 'send' === act ? 'slip' : 'doc' } } );
		} else if ( 'remove' === act ) {
			if ( window.confirm( b.getAttribute( 'data-ask' ) ) ) {
				call( '/doc', { method: 'DELETE' } );
			}
		} else if ( 'add' === act ) {
			var f = document.createElement( 'input' );
			f.type = 'file';
			f.accept = '.pdf,.jpg,.jpeg,.png';
			f.addEventListener( 'change', function () {
				if ( f.files[ 0 ] ) {
					var d = new FormData();
					d.append( 'doc', f.files[ 0 ] );
					call( '/doc', { method: 'POST', body: d } );
				}
			} );
			f.click();
		}
	} );
} )();
