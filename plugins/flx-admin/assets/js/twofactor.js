/*
 * Two-step verification cards: profile page, My account, shortcode and the setup step at sign-in; plus the small
 * helpers of the code page (wp-login.php?action=flxr_2fa). Texts and data come from two-factor-account.php.
 */
( function () {
	'use strict';
	var C = window.FLXR_2FA || {}, T = C.i18n || {}, d = document;

	function t( key, value ) {
		return String( T[ key ] || key ).replace( '%s', value === undefined ? '' : value );
	}
	/** el( 'div', { class: 'x', onclick: fn }, child | [children] ): text is always set as text. */
	function el( tag, props, kids ) {
		var n = d.createElement( tag );
		Object.keys( props || {} ).forEach( function ( k ) {
			var v = props[ k ];
			if ( v === null || v === undefined || v === false ) { return; }
			if ( k.slice( 0, 2 ) === 'on' ) { n.addEventListener( k.slice( 2 ), v ); } else if ( k === 'svg' ) { n.innerHTML = v; } else { n.setAttribute( k, v === true ? '' : v ); }
		} );
		[].concat( kids === undefined ? [] : kids ).forEach( function ( c ) {
			if ( c ) { n.appendChild( typeof c === 'string' ? d.createTextNode( c ) : c ); }
		} );
		return n;
	}
	var S = {
		shield: '<path d="M12 3 5 6v5.5c0 4.4 2.9 7.7 7 9.5 4.1-1.8 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
		key: '<circle cx="8" cy="15" r="4.5"/><path d="m11.3 11.7 8.2-8.2M16 7l3 3M13.5 9.5l2 2"/>',
		device: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
		next: '<path d="m9 5 7 7-7 7"/>',
		back: '<path d="m15 5-7 7 7 7"/>',
		copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
		check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>'
	};
	function svg( name ) {
		return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + S[ name ] + '</svg>';
	}
	function icon( name, cls ) { return el( 'span', { class: cls || 'flx2fa-ic', svg: svg( name ) } ); }

	function copy( text, button, label ) {
		var done = function () {
			button.textContent = t( 'copied' );
			setTimeout( function () { button.textContent = label; }, 1800 );
		};
		var old = function () {
			var a = el( 'textarea', { style: 'position:fixed;opacity:0' } );
			a.value = text;
			d.body.appendChild( a );
			a.select();
			try { d.execCommand( 'copy' ); done(); } catch ( e ) { /* the text stays on the screen */ }
			a.remove();
		};
		if ( navigator.clipboard && window.isSecureContext ) { navigator.clipboard.writeText( text ).then( done, old ); } else { old(); }
	}

	function mount( root ) {
		var data = JSON.parse( root.getAttribute( 'data-flx2fa' ) );
		var state = data.state, nonce = data.nonce, timer = 0;

		function call( op, more ) {
			var f = new FormData();
			f.append( 'action', 'flxr_2fa' );
			f.append( 'nonce', nonce );
			f.append( 'op', op );
			Object.keys( more || {} ).forEach( function ( k ) { f.append( k, more[ k ] ); } );
			return fetch( C.ajax, { method: 'POST', body: f, credentials: 'same-origin' } ).then( function ( r ) {
				return r.json().catch( function () { return { error: t( 'failed' ) }; } );
			}, function () { return { error: t( 'failed' ) }; } ).then( function ( r ) {
				if ( r.nonce ) { nonce = r.nonce; }
				if ( r.state ) { state = r.state; }
				return r;
			} );
		}
		function view( kids, focus ) {
			clearInterval( timer );
			root.textContent = '';
			[].concat( kids ).forEach( function ( k ) { if ( k ) { root.appendChild( k ); } } );
			var f = focus === false ? null : root.querySelector( '[data-focus]' );
			if ( f ) { f.focus( { preventScroll: true } ); }
		}
		function button( label, fn, kind ) {
			return el( 'button', { type: 'button', class: 'button flx2fa-btn' + ( kind === 'main' ? ' button-primary is-main' : kind === 'bad' ? ' is-bad' : '' ), onclick: fn }, label );
		}
		function message() { return el( 'p', { class: 'flx2fa-error', role: 'alert', hidden: true } ); }
		function tell( box, r ) { box.textContent = r.error || t( 'failed' ); box.hidden = false; }
		function method( key ) { return state.methods.filter( function ( m ) { return m.key === key; } )[ 0 ]; }

		/** Page of one card: back, icon, title, text, content. */
		function page( o ) {
			view( el( 'div', { class: 'flx2fa-detail' }, [
				o.back === false ? null : el( 'button', { type: 'button', class: 'flx2fa-back', onclick: o.back || home }, [ icon( 'back' ), t( 'back' ) ] ),
				el( 'div', { class: 'flx2fa-title' }, [
					o.svg ? el( 'span', { class: 'flx2fa-badge', svg: o.svg } ) : icon( o.icon || 'shield', 'flx2fa-badge' ),
					el( 'div', {}, [ el( 'h3', { tabindex: '-1', 'data-focus': true }, o.title ), o.text ? el( 'p', {}, o.text ) : null ] )
				] )
			].concat( o.body || [] ) ) );
		}

		/** Code field with its button; check( code ) → promise of the reply, ok( reply ). */
		function codeForm( label, check, ok, backup, password ) {
			var err = message();
			var input = el( 'input', password
				? { type: 'password', class: 'flx2fa-phone', autocomplete: 'current-password', 'aria-label': t( 'password' ) }
				: backup
				? { type: 'text', class: 'flx2fa-code is-backup', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: '20', placeholder: 'xxxx-xxxx-xxxx', 'aria-label': t( 'backup' ) }
				: { type: 'text', class: 'flx2fa-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '7', placeholder: '000000', 'aria-label': t( 'code' ) } );
			var go = button( label, send, 'main' ), busy = false;
			function send() {
				var v = password ? input.value : input.value.trim();
				if ( busy || ! v ) { input.focus(); return; }
				busy = true; go.disabled = true; err.hidden = true;
				check( v ).then( function ( r ) {
					busy = false; go.disabled = false;
					if ( r.error ) { tell( err, r ); input.select(); return; }
					ok( r );
				} );
			}
			input.addEventListener( 'keydown', function ( e ) { if ( e.key === 'Enter' ) { e.preventDefault(); send(); } } );
			if ( ! backup && ! password ) {
				input.addEventListener( 'input', function () {
					input.value = input.value.replace( /\D/g, '' ).slice( 0, 6 );
					if ( input.value.length === 6 ) { send(); }
				} );
			}
			return el( 'div', { class: 'flx2fa-codeform' }, [ el( 'div', { class: 'flx2fa-row' }, [ input, go ] ), err ] );
		}
		/** "Send a new code", waiting out the pause first. */
		function resend( seconds, again ) {
			var b = el( 'button', { type: 'button', class: 'flx2fa-link', onclick: function () { b.disabled = true; again(); } } );
			countdown( b, seconds );
			return b;
		}
		function countdown( b, seconds ) {
			var left = seconds;
			function draw() { b.disabled = left > 0; b.textContent = left > 0 ? t( 'resendIn', left ) : t( 'resend' ); if ( left <= 0 ) { clearInterval( timer ); } left--; }
			clearInterval( timer );
			timer = setInterval( draw, 1000 );
			draw();
		}

		/** Runs an action that needs a fresh code: asks for one when the server says so, then tries again. */
		function guarded( op, more, ok, fail ) {
			call( op, more ).then( function ( r ) {
				if ( r.code === 'verify' ) { confirmMe( function () { guarded( op, more, ok, fail ); } ); } else if ( r.error ) { fail( r ); } else { ok( r ); }
			} );
		}
		function confirmMe( then, key ) {
			if ( ! state.on ) {
				page( { title: t( 'who' ), text: t( 'whoPass' ), body: [ codeForm( t( 'next' ), function ( v ) { return call( 'verify', { method: 'password', code: v } ); }, then, false, true ) ] } );
				root.querySelector( 'input' ).focus();
				return;
			}
			var use = key || ( state.usable[ 0 ] || {} ).key || 'backup';
			var sends = use !== 'totp' && use !== 'backup';
			function show( r ) {
				var body = [];
				if ( r && r.error ) { var e = message(); tell( e, r ); body.push( e ); }
				if ( sends && r && r.target ) { body.push( el( 'p', {}, t( 'sentTo', r.target ) ) ); }
				body.push( codeForm( t( 'verify' ), function ( code ) { return call( 'verify', { method: use, code: code } ); }, then, use === 'backup' ) );
				page( { title: t( 'who' ), text: t( 'whoT' ), body: body.concat( [ el( 'div', { class: 'flx2fa-ways' }, state.usable.filter( function ( m ) { return m.key !== use; } ).map( function ( m ) {
					return el( 'button', { type: 'button', class: 'flx2fa-link', onclick: function () { confirmMe( then, m.key ); } }, m.label );
				} ).concat( use !== 'backup' && state.backup ? [ el( 'button', { type: 'button', class: 'flx2fa-link', onclick: function () { confirmMe( then, 'backup' ); } }, t( 'useBackup' ) ) ] : [] ) ) ] ) } );
				if ( sends && r && ! r.error ) { root.querySelector( '.flx2fa-ways' ).prepend( resend( r.wait, function () { confirmMe( then, use ); } ) ); }
				var i = root.querySelector( '.flx2fa-code' );
				if ( i ) { i.focus(); }
			}
			if ( sends ) { call( 'ask', { method: use } ).then( show ); } else { show(); }
		}

		function card( o ) {
			return el( 'button', { type: 'button', class: 'flx2fa-card' + ( o.on ? ' is-on' : '' ), onclick: o.open }, [
				o.svg ? el( 'span', { class: 'flx2fa-badge', svg: o.svg } ) : icon( o.icon, 'flx2fa-badge' ),
				el( 'span', { class: 'flx2fa-card-b' }, [
					el( 'span', { class: 'flx2fa-card-t' }, [ el( 'strong', {}, o.title ) ].concat( ( o.tags || [] ).map( function ( g ) { return el( 'em', { class: 'flx2fa-tag' + ( g[ 1 ] ? ' is-' + g[ 1 ] : '' ) }, g[ 0 ] ); } ) ) ),
					el( 'span', { class: 'flx2fa-card-d' }, o.text )
				] ),
				icon( 'next', 'flx2fa-go-ic' )
			] );
		}

		function home() {
			var cards = state.methods.map( function ( m ) {
				var tags = m.on ? [ [ t( 'on' ), 'ok' ] ] : m.best && ! state.on ? [ [ t( 'best' ), 'best' ] ] : [];
				if ( m.primary && state.usable.length > 1 ) { tags.push( [ t( 'first' ) ] ); }
				return card( { svg: m.icon, title: m.label, text: m.on && m.target ? m.target : m.text, tags: tags, on: m.on, open: function () { return m.on ? manage( m.key ) : setup( m.key ); } } );
			} );
			var extra = ! state.on ? [] : [
				card( { icon: 'key', title: t( 'backup' ), text: t( 'backupLeft', state.backup ), tags: state.backup < 3 ? [ [ '!', 'warn' ] ] : [], open: backup } ),
				card( { icon: 'device', title: t( 'devices' ), text: state.devices.length ? state.devices.map( function ( x ) { return x.name; } ).join( ' · ' ) : t( 'devicesT' ), open: devices } )
			];
			view( [
				el( 'div', { class: 'flx2fa-status' + ( state.on ? ' is-on' : '' ) }, [ icon( 'shield' ), el( 'div', {}, [ el( 'strong', {}, t( state.on ? 'protected' : 'open' ) ), el( 'p', {}, t( state.on ? 'protectedT' : 'openT' ) ) ] ) ] ),
				state.methods.length ? el( 'div', { class: 'flx2fa-cards' }, cards.concat( extra ) ) : el( 'p', {}, t( 'none' ) ),
				state.on && data.next ? el( 'div', { class: 'flx2fa-acts' }, [ button( t( 'next' ), leave, 'main' ) ] ) : null
			], false );
		}
		function leave() { location.href = data.next; }

		/* ---------- turning a method on ---------- */
		function setup( key ) {
			var m = method( key );
			if ( key === 'totp' ) {
				guarded( 'start', { method: key }, app, oops( m ) );
			} else if ( key === 'email' ) {
				page( { svg: m.icon, title: m.label, text: t( 'mailTo', m.account ), body: sendBox( m, function () { return ''; } ) } );
			} else {
				var err = message(), input = el( 'input', { type: 'tel', class: 'flx2fa-phone', autocomplete: 'tel', inputmode: 'tel', placeholder: '+90 532 123 45 67', id: 'flx2fa-tel' } );
				input.value = state.phone || '';
				page( { svg: m.icon, title: m.label, text: m.text, body: [ el( 'label', { class: 'flx2fa-label', for: 'flx2fa-tel' }, t( 'phone' ) ), input, el( 'p', { class: 'flx2fa-hint' }, t( 'phoneT' ) ) ].concat( sendBox( m, function () { return input.value; } ), [ err ] ) } );
				input.addEventListener( 'keydown', function ( e ) { if ( e.key === 'Enter' ) { e.preventDefault(); root.querySelector( '.is-main' ).click(); } } );
			}
		}
		function oops( m ) {
			return function ( r ) { var e = message(); tell( e, r ); page( { svg: m.icon, title: m.label, body: [ e ] } ); };
		}
		function sendBox( m, phone ) {
			var err = message();
			var b = button( t( 'send' ), function () {
				var number = phone();
				b.disabled = true; err.hidden = true;
				guarded( 'start', { method: m.key, phone: number }, function ( r ) { sent( m, number, r ); }, function ( r ) {
					b.disabled = false;
					if ( root.contains( err ) ) { tell( err, r ); } else { oops( m )( r ); }
				} );
			}, 'main' );
			return [ el( 'div', { class: 'flx2fa-acts' }, [ b ] ), err ];
		}
		function sent( m, number, r ) {
			page( { svg: m.icon, title: m.label, text: t( 'sentTo', r.target ), back: function () { setup( m.key ); }, body: [
				codeForm( t( 'turnOn' ), function ( code ) { return call( 'confirm', { method: m.key, code: code, phone: number } ); }, finished ),
				resend( r.wait, function () { guarded( 'start', { method: m.key, phone: number }, function ( x ) { sent( m, number, x ); }, oops( m ) ); } )
			] } );
			root.querySelector( '.flx2fa-code' ).focus();
		}
		function app( r ) {
			var m = method( 'totp' ), pretty = r.secret.replace( /(.{4})(?=.)/g, '$1 ' ), qr = window.qrcode( 0, 'M' );
			qr.addData( r.uri );
			qr.make();
			var box = el( 'div', { class: 'flx2fa-qr', role: 'img', 'aria-label': t( 'qr' ), svg: qr.createSvgTag( { cellSize: 4, margin: 8, scalable: true } ) } );
			var copyKey = button( t( 'copy' ), function () { copy( r.secret, copyKey, t( 'copy' ) ); } );
			var copyLink = button( t( 'link' ), function () { copy( r.uri, copyLink, t( 'link' ) ); } );
			function step( n, title, text, kids ) {
				return el( 'li', { class: 'flx2fa-step' }, [ el( 'span', { class: 'flx2fa-n', 'aria-hidden': 'true' }, String( n ) ), el( 'div', {}, [ el( 'h4', {}, title ), text ? el( 'p', {}, text ) : null ].concat( kids || [] ) ) ] );
			}
			page( { svg: m.icon, title: m.label, text: m.text, body: [ el( 'ol', { class: 'flx2fa-steps' }, [
				step( 1, t( 'step1' ), t( 'step1T' ) ),
				step( 2, t( 'step2' ), t( 'step2T' ), [
					el( 'div', { class: 'flx2fa-scan' }, [ box, el( 'div', { class: 'flx2fa-byhand' }, [
						el( 'a', { class: 'button flx2fa-btn flx2fa-openapp', href: r.uri }, t( 'openApp' ) ),
						el( 'p', { class: 'flx2fa-hint' }, t( 'cannotScan' ) ),
						el( 'div', { class: 'flx2fa-key' }, [ el( 'code', { 'aria-label': t( 'key' ) }, pretty ), copyKey ] ),
						copyLink
					] ) ] )
				] ),
				step( 3, t( 'step3' ), '', [ codeForm( t( 'turnOn' ), function ( code ) { return call( 'confirm', { method: 'totp', code: code } ); }, finished ) ] )
			] ) ] } );
		}
		function finished( r ) { if ( r.codes && r.codes.length ) { codes( r.codes ); } else { home(); } }

		/** Backup codes, shown once. */
		function codes( list ) {
			var text = t( 'site' ) + '\n' + t( 'backup' ) + '\n\n' + list.join( '\n' ) + '\n';
			var c = button( t( 'copy' ), function () { copy( text, c, t( 'copy' ) ); } );
			page( { icon: 'key', back: false, title: t( 'backupSave' ), text: t( 'backupSaveT' ), body: [
				el( 'ul', { class: 'flx2fa-codes' }, list.map( function ( x ) { return el( 'li', {}, el( 'code', {}, x ) ); } ) ),
				el( 'div', { class: 'flx2fa-acts' }, [ c, el( 'a', { class: 'button flx2fa-btn', download: 'backup-codes.txt', href: 'data:text/plain;charset=utf-8,' + encodeURIComponent( text ) }, t( 'download' ) ), button( t( 'saved' ), data.next ? leave : home, 'main' ) ] )
			] } );
		}

		/* ---------- a method that is on ---------- */
		function manage( key ) {
			var m = method( key ), err = message(), acts = [];
			var bad = function ( r ) { if ( root.contains( err ) ) { tell( err, r ); } else { oops( m )( r ); } };
			if ( ! m.primary && state.usable.length > 1 ) { acts.push( button( t( 'makeFirst' ), function () { call( 'primary', { method: key } ).then( function ( r ) { if ( r.error ) { bad( r ); } else { home(); } } ); } ) ); }
			if ( m.stale && m.offered ) { acts.push( el( 'p', {}, t( 'newAddressT', m.account ) ), button( t( 'newAddress' ), function () { setup( key ); } ) ); }
			if ( m.offered && key !== 'email' ) { acts.push( button( t( key === 'totp' ? 'again' : 'changePhone' ), function () { setup( key ); } ) ); }
			var off = button( t( 'turnOff' ), function () {
				off.replaceWith( el( 'div', { class: 'flx2fa-ask' }, [ el( 'strong', {}, t( 'turnOffAsk' ) ), state.methods.filter( function ( x ) { return x.on; } ).length < 2 ? el( 'p', {}, t( 'lastAsk' ) ) : null, el( 'div', { class: 'flx2fa-acts' }, [
					button( t( 'turnOff' ), function () { guarded( 'remove', { method: key }, home, bad ); }, 'bad' ),
					button( t( 'cancel' ), function () { manage( key ); } )
				] ) ] ) );
			}, 'bad' );
			page( { svg: m.icon, title: m.label, text: m.target || ( key === 'totp' ? t( 'againText' ) : m.text ), body: [ el( 'div', { class: 'flx2fa-acts is-stack' }, acts.concat( off ) ), err ] } );
		}
		function backup() {
			var err = message();
			page( { icon: 'key', title: t( 'backup' ), text: t( 'backupLeft', state.backup ) + '. ' + t( 'backupNewT' ), body: [
				el( 'div', { class: 'flx2fa-acts' }, [ button( t( 'backupNew' ), function () { guarded( 'backup', {}, function ( r ) { codes( r.codes ); }, function ( r ) { if ( root.contains( err ) ) { tell( err, r ); } else { home(); } } ); }, 'main' ) ] ), err
			] } );
		}
		function devices() {
			page( { icon: 'device', title: t( 'devices' ), text: t( state.devices.length ? 'devicesT' : 'devicesNone' ), body: state.devices.length ? [
				el( 'ul', { class: 'flx2fa-devices' }, state.devices.map( function ( x ) { return el( 'li', {}, [ icon( 'device' ), el( 'span', {}, [ el( 'strong', {}, x.name ), el( 'small', {}, x.until ) ] ), x.here ? el( 'em', { class: 'flx2fa-tag is-ok' }, t( 'thisDevice' ) ) : null ] ); } ) ),
				el( 'div', { class: 'flx2fa-acts' }, [ button( t( 'forget' ), function () { call( 'forget' ).then( home ); }, 'bad' ) ] )
			] : [] } );
		}

		home();
	}

	/* The code page: only digits, sends itself when complete, "send a new code" waits out its pause. */
	function codePage( form ) {
		var input = form.querySelector( '#flx2fa-code' ), go = form.querySelector( '.flx2fa-go' ), again = form.querySelector( '[data-wait]' ), sent = false;
		if ( ! input.classList.contains( 'is-backup' ) ) {
			input.addEventListener( 'input', function () {
				input.value = input.value.replace( /\D/g, '' ).slice( 0, 6 );
				if ( input.value.length === 6 && ! sent ) { go.click(); }
			} );
		}
		form.addEventListener( 'submit', function ( e ) {
			if ( sent ) { e.preventDefault(); return; }
			sent = true;
		} );
		window.addEventListener( 'pageshow', function () { sent = false; } );
		if ( again ) {
			var left = parseInt( again.getAttribute( 'data-wait' ), 10 ) || 0, label = again.textContent;
			var tick = setInterval( draw, 1000 );
			draw();
		}
		function draw() {
			again.disabled = left > 0;
			again.textContent = left > 0 ? t( 'resendIn', left ) : label;
			if ( left-- <= 0 ) { clearInterval( tick ); }
		}
	}

	/* Somebody else's profile: reset. */
	function resetButton( b ) {
		b.addEventListener( 'click', function () {
			var ask = window.flxDialog && window.flxDialog.confirm ? window.flxDialog.confirm( { title: b.getAttribute( 'data-ask' ), ok: b.textContent, danger: true } ) : Promise.resolve( window.confirm( b.getAttribute( 'data-ask' ) ) );
			ask.then( function ( yes ) {
				if ( ! yes ) { return; }
				var f = new FormData();
				f.append( 'action', 'flxr_2fa_reset' );
				f.append( 'user_id', b.getAttribute( 'data-flx2fa-reset' ) );
				f.append( 'nonce', b.getAttribute( 'data-nonce' ) );
				b.disabled = true;
				fetch( C.ajax, { method: 'POST', body: f, credentials: 'same-origin' } ).then( function ( r ) { return r.json(); } ).then( function ( r ) {
					if ( r && r.success ) { location.reload(); return; }
					b.disabled = false;
					window.alert( ( r && r.data && r.data.message ) || t( 'failed' ) );
				}, function () { b.disabled = false; window.alert( t( 'failed' ) ); } );
			} );
		} );
	}

	function start() {
		[].forEach.call( d.querySelectorAll( '[data-flx2fa]' ), mount );
		[].forEach.call( d.querySelectorAll( '[data-flx2fa-reset]' ), resetButton );
		var form = d.getElementById( 'flx2fa-form' );
		if ( form ) { codePage( form ); }
	}
	if ( d.readyState === 'loading' ) { d.addEventListener( 'DOMContentLoaded', start ); } else { start(); }
} )();
