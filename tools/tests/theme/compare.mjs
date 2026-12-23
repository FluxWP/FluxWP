// Before / after comparison of the theme's look: screenshots and computed styles.
//
//   node compare.mjs capture <base url> <urls.json> <out dir> [--only=home,shop] [--fast]
//   node compare.mjs diff <before dir> <after dir> [--report=file.json]
//
// NODE_PATH must reach playwright (no dependency is added to the repo); PW_CHROMIUM = browser binary.
// Every page is opened once per role (visitor / member) and photographed at 1360, 768 and 360 px in light and
// dark. Computed styles of every element and its ::before / ::after are kept too, so closed windows and menus
// are compared as well. External requests are cut, motion is off.
// urls.json: { name: "/path/" }; "#dolu" = with a product in the cart, "#uye" = member only.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { join } from 'node:path';
const { chromium } = createRequire( join( process.env.NODE_PATH || process.cwd(), 'x.js' ) )( 'playwright' );

const [ cmd, ...rest ] = process.argv.slice( 2 );
const args = rest.filter( ( a ) => ! a.startsWith( '--' ) );
const flag = ( n ) => { const f = rest.find( ( a ) => a === '--' + n || a.startsWith( '--' + n + '=' ) ); return f ? f.split( '=' )[ 1 ] ?? true : null; };
const WIDTHS = [ 1360, 768, 360 ];
const SCHEMES = [ 'light', 'dark' ];
const MEMBER_ALSO = [ 'home', 'post', 'shop', 'product', 'cart', 'checkout', 'account' ];
const VISITOR_NOT = '#uye';

// Runs in the page.
function readStyles() {
	const table = new Map(), out = {};
	const skip = new Set( [ 'SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT', 'META' ] );
	const id = ( s ) => { if ( ! table.has( s ) ) table.set( s, table.size ); return table.get( s ); };
	const val = ( el, ps ) => {
		const cs = getComputedStyle( el, ps );
		if ( ps && ( cs.content === 'none' || cs.content === 'normal' ) ) return -1;
		let s = '';
		for ( let i = 0; i < cs.length; i++ ) if ( ! cs[ i ].startsWith( '--' ) ) s += cs[ i ] + ':' + cs.getPropertyValue( cs[ i ] ) + '\n'; // custom properties come in random order
		return id( s );
	};
	const walk = ( el, path ) => {
		out[ path ] = [ val( el ), val( el, '::before' ), val( el, '::after' ) ];
		if ( el.namespaceURI !== 'http://www.w3.org/1999/xhtml' ) return;
		const n = {};
		for ( const c of el.children ) {
			if ( skip.has( c.tagName ) ) continue;
			const k = c.tagName.toLowerCase() + ( c.classList[ 0 ] ? '.' + c.classList[ 0 ] : '' );
			n[ k ] = ( n[ k ] || 0 ) + 1;
			walk( c, path + '>' + k + ':' + n[ k ] );
		}
	};
	walk( document.body, 'body' );
	return { table: [ ...table.keys() ], out };
}

async function settle( page ) {
	await page.evaluate( async () => {
		document.querySelectorAll( 'img[loading=lazy]' ).forEach( ( i ) => { i.loading = 'eager'; } );
		for ( let y = 0; y < document.body.scrollHeight; y += 700 ) { window.scrollTo( 0, y ); await new Promise( ( r ) => setTimeout( r, 15 ) ); }
		window.scrollTo( 0, 0 );
		await document.fonts.ready;
		await Promise.all( [ ...document.images ].map( ( i ) => Promise.race( [ i.decode().catch( () => {} ), new Promise( ( r ) => setTimeout( r, 30000 ) ) ] ) ) );
	} );
}
const FREEZE = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}';

async function shoot( page, dir, name, { full = true, styles = true, widths = WIDTHS } = {} ) {
	await page.screenshot( { fullPage: full } ); // The first one may still lack pictures below the fold.
	for ( const w of widths ) {
		await page.setViewportSize( { width: w, height: 900 } );
		for ( const sch of SCHEMES ) {
			await page.emulateMedia( { colorScheme: sch, reducedMotion: 'reduce' } );
			await page.waitForTimeout( 120 );
			writeFileSync( join( dir, `${ name }.${ w }.${ sch }.png` ), await page.screenshot( { fullPage: full, animations: 'disabled' } ) );
			if ( styles && ( sch === 'light' || w === 1360 ) ) {
				writeFileSync( join( dir, `${ name }.${ w }.${ sch }.css.gz` ), gzipSync( JSON.stringify( await page.evaluate( readStyles ) ) ) );
			}
		}
	}
}

// Windows and menus that open on a click.
const STATES = {
	'search-open': async ( p ) => { await p.click( '.wp-block-search__button >> visible=true' ); await p.waitForSelector( '.flx-search-modal, dialog[open]', { state: 'visible' } ); },
	'login-open': async ( p ) => { await p.click( '.flx-hs__btn--hesap, .flx-hs a[href*="hesab"], .flx-hs a[href*="account"]' ); await p.waitForSelector( '.flx-auth-modal', { state: 'visible' } ); await p.waitForFunction( () => ! [ ...document.querySelectorAll( '.flx-auth-modal .flx-sk' ) ].some( ( e ) => e.checkVisibility( { opacityProperty: true, visibilityProperty: true } ) ), null, { timeout: 60000 } ); await p.waitForTimeout( 1500 ); },
	'mini-cart-open': async ( p ) => { await p.click( '.wc-block-mini-cart__button' ); await p.waitForSelector( '.wc-block-mini-cart__drawer', { state: 'visible' } ); await p.waitForTimeout( 1500 ); },
	'menu-open': async ( p ) => { await p.setViewportSize( { width: 360, height: 780 } ); await p.click( '.wp-block-navigation__responsive-container-open >> visible=true' ); await p.waitForTimeout( 500 ); },
};

/** Differences nobody sees. The same place written in two ways: `background:none` and `background:0 0` (what a minifier makes of it). */
const same = ( s ) => ( s || '' ).replace( /"?Nunito( Sans)? Fallback"?, /g, '' ) // same measurements, not what is drawn
	.replace( /background-position: ?0(?:px|%) (0px|50%)(?=\n|$)/g, ( m, y ) => 'background-position:0% ' + ( '0px' === y ? '0%' : y ) );

async function capture( base, urlsFile, out ) {
	mkdirSync( out, { recursive: true } );
	const only = flag( 'only' ) ? String( flag( 'only' ) ).split( ',' ) : null;
	const urls = JSON.parse( readFileSync( urlsFile, 'utf8' ) );
	const browser = await chromium.launch( { executablePath: process.env.PW_CHROMIUM || undefined } );
	const sizes = {}, errors = [];
	const context = async ( member, cookie = true ) => {
		const c = await browser.newContext( { locale: 'tr-TR', reducedMotion: 'reduce', viewport: { width: 1360, height: 900 } } );
		await c.route( ( u ) => u.origin !== new URL( base ).origin, ( r ) => r.abort() );
		if ( cookie ) await c.addInitScript( () => { try { localStorage.setItem( 'flx_cerez', 'zorunlu:' + ( ( window.flxConsent || {} ).rev || 1 ) ); } catch ( e ) {} } );
		if ( member ) {
			const p = await c.newPage();
			p.setDefaultTimeout( 90000 );
			await p.goto( base + '/wp-login.php' );
			await p.waitForTimeout( 400 ); // wp-login.php moves the focus and clears the field after 200 ms.
			await p.fill( '#user_login', 'uye' ); await p.fill( '#user_pass', 'uye' );
			await Promise.all( [ p.waitForURL( ( u ) => ! u.pathname.endsWith( 'wp-login.php' ) ), p.click( '#wp-submit' ) ] );
			await p.close();
		}
		return c;
	};
	const open = async ( c, name, path ) => {
		const page = await c.newPage();
		const got = [];
		page.on( 'pageerror', ( e ) => errors.push( name + ': ' + e.message ) );
		page.on( 'response', async ( r ) => {
			const t = r.request().resourceType();
			if ( [ 'stylesheet', 'script' ].includes( t ) && r.ok() ) got.push( ( async () => [ t, new URL( r.url() ).pathname, ( await r.body().catch( () => '' ) ).length ] )() );
		} );
		for ( let i = 0; ; i++ ) {
			try { await page.goto( base + path.split( '#' )[ 0 ], { waitUntil: 'load', timeout: 90000 } ); break; } catch ( e ) { if ( i > 1 ) throw e; }
		}
		await page.waitForLoadState( 'networkidle', { timeout: 20000 } ).catch( () => {} );
		// The banner is compared on its own (state "cookie"); elsewhere it would only cover the page.
		await page.addStyleTag( { content: FREEZE } );
		sizes[ name ] = await Promise.all( got );
		return page;
	};
	const run = async ( member ) => {
		const role = member ? 'member' : 'visitor';
		const list = Object.entries( urls ).filter( ( [ n, u ] ) => ( member ? u.endsWith( VISITOR_NOT ) || MEMBER_ALSO.includes( n ) : ! u.endsWith( VISITOR_NOT ) ) && ( ! only || only.includes( n ) ) );
		const c = await context( member );
		const full = await context( member );
		if ( list.some( ( [ , u ] ) => u.endsWith( '#dolu' ) ) && urls.product ) {
			const p = await full.newPage();
			await p.goto( base + urls.product );
			await p.click( '.single_add_to_cart_button' );
			await p.waitForLoadState( 'networkidle' ).catch( () => {} );
			await p.close();
		}
		for ( const [ name, path ] of list ) {
			const key = `${ role }.${ name }`;
			try {
				const page = await open( path.endsWith( '#dolu' ) ? full : c, key, path );
				await page.evaluate( () => { const b = document.getElementById( 'flx-cookie' ); if ( b ) b.style.display = 'none'; } );
				await settle( page );
				await shoot( page, out, key, { styles: ! flag( 'fast' ) } );
				await page.close();
				console.log( key );
			} catch ( e ) { errors.push( key + ': ' + e.message.split( '\n' )[ 0 ] ); console.log( key, 'ERROR', e.message.split( '\n' )[ 0 ] ); }
		}
		for ( const [ name, act ] of Object.entries( STATES ) ) {
			if ( ( only && ! only.includes( name ) ) || ( member && 'login-open' === name ) ) continue;
			const key = `${ role }.state-${ name }`;
			try {
				const page = await open( name === 'mini-cart-open' ? full : c, key, '/' );
				await page.evaluate( () => { const b = document.getElementById( 'flx-cookie' ); if ( b ) b.style.display = 'none'; } );
				await act( page );
				await shoot( page, out, key, { full: false, widths: 'menu-open' === name ? [ 360 ] : [ 1360, 360 ] } );
				await page.close();
				console.log( key );
			} catch ( e ) { console.log( key, 'not available:', e.message.split( '\n' )[ 0 ] ); }
		}
		await c.close(); await full.close();
	};
	await Promise.all( [ run( false ), run( true ) ] );
	if ( ! only || only.includes( 'cookie' ) ) {
		const c = await context( false, false );
		const page = await open( c, 'visitor.state-cookie', '/' );
		await page.waitForTimeout( 800 );
		await shoot( page, out, 'visitor.state-cookie', { full: false } );
		await c.close();
	}
	const old = existsSync( join( out, 'sizes.json' ) ) ? JSON.parse( readFileSync( join( out, 'sizes.json' ), 'utf8' ) ) : {};
	writeFileSync( join( out, 'sizes.json' ), JSON.stringify( { ...old, ...sizes }, null, 1 ) );
	writeFileSync( join( out, 'errors.json' ), JSON.stringify( errors, null, 1 ) );
	console.log( 'errors:', errors.length, errors.slice( 0, 10 ) );
	await browser.close();
}

const parse = ( s ) => Object.fromEntries( s.split( '\n' ).filter( Boolean ).map( ( x ) => { const i = x.indexOf( ':' ); return [ x.slice( 0, i ), x.slice( i + 1 ) ]; } ) );
async function diff( a, b ) {
	const report = [];
	let shots = 0, styles = 0, nodes = 0;
	const browser = await chromium.launch( { executablePath: process.env.PW_CHROMIUM || undefined } );
	const page = await browser.newPage();
	const pixels = ( x, y ) => page.evaluate( async ( [ p, q ] ) => {
		const load = async ( d ) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = new OffscreenCanvas( i.width, i.height ), g = c.getContext( '2d' ); g.drawImage( i, 0, 0 ); return [ i.width, i.height, g.getImageData( 0, 0, i.width, i.height ).data ]; };
		const [ w, h, d ] = await load( p ), [ w2, h2, e ] = await load( q );
		if ( w !== w2 || h !== h2 ) return { size: `${ w }x${ h } → ${ w2 }x${ h2 }` };
		let n = 0, box = [ w, h, 0, 0 ];
		for ( let i = 0; i < d.length; i += 4 ) if ( Math.abs( d[ i ] - e[ i ] ) + Math.abs( d[ i + 1 ] - e[ i + 1 ] ) + Math.abs( d[ i + 2 ] - e[ i + 2 ] ) > 12 ) { n++; const X = ( i / 4 ) % w, Y = Math.floor( i / 4 / w ); box = [ Math.min( box[ 0 ], X ), Math.min( box[ 1 ], Y ), Math.max( box[ 2 ], X ), Math.max( box[ 3 ], Y ) ]; }
		return { pixels: n, box };
	}, [ x.toString( 'base64' ), y.toString( 'base64' ) ] );
	const only = flag( 'only' ) ? String( flag( 'only' ) ).split( ',' ) : null;
	for ( const f of readdirSync( a ).sort() ) {
		if ( ! /\.(png|css\.gz)$/.test( f ) || ( only && ! only.some( ( o ) => f.includes( '.' + o + '.' ) || f.includes( 'state-' + o + '.' ) ) ) ) continue;
		if ( ! existsSync( join( b, f ) ) ) { report.push( { file: f, missing: true } ); continue; }
		const x = readFileSync( join( a, f ) ), y = readFileSync( join( b, f ) );
		if ( f.endsWith( '.png' ) ) {
			shots++;
			if ( ! x.equals( y ) ) { const r = await pixels( x, y ); if ( r.size || r.pixels ) report.push( { file: f, ...r } ); }
			continue;
		}
		styles++;
		const p = JSON.parse( gunzipSync( x ) ), q = JSON.parse( gunzipSync( y ) ), list = [];
		for ( const k of new Set( [ ...Object.keys( p.out ), ...Object.keys( q.out ) ] ) ) {
			nodes++;
			// Closed windows: since 0.11 they are made, and their style is switched on, when they are about to open.
			if ( /^body>dialog\.flx-search-modal/.test( k ) && ! f.includes( 'search-open.' ) ) continue;
			if ( /^body>dialog\.flx-auth-modal/.test( k ) && ! f.includes( 'login-open.' ) ) continue;
			if ( /^body>div\.flx-cookie/.test( k ) && ! f.includes( 'state-cookie.' ) ) continue;
			if ( ! p.out[ k ] || ! q.out[ k ] ) { list.push( [ k, p.out[ k ] ? 'gone' : 'new' ] ); continue; }
			[ '', '::before', '::after' ].forEach( ( ps, i ) => {
				const s = same( p.table[ p.out[ k ][ i ] ] ), t = same( q.table[ q.out[ k ][ i ] ] );
				if ( s === t ) return;
				const m = parse( s ), n = parse( t );
				list.push( [ k + ps, Object.keys( { ...m, ...n } ).filter( ( z ) => m[ z ] !== n[ z ] ).slice( 0, 8 ).map( ( z ) => `${ z }: ${ m[ z ] } → ${ n[ z ] }` ) ] );
			} );
		}
		if ( list.length ) report.push( { file: f, count: list.length, first: list.slice( 0, flag( 'all' ) ? 999 : 6 ) } );
	}
	await browser.close();
	if ( flag( 'report' ) ) writeFileSync( String( flag( 'report' ) ), JSON.stringify( report, null, 1 ) );
	console.log( `${ shots } screenshots, ${ styles } style dumps (${ nodes } nodes) compared; ${ report.length } differ` );
	for ( const r of report.slice( 0, 40 ) ) console.log( JSON.stringify( r ).slice( 0, 700 ) );
	process.exitCode = report.length ? 1 : 0;
}

if ( 'capture' === cmd ) await capture( ...args );
else if ( 'diff' === cmd ) await diff( ...args );
else { console.error( 'capture | diff' ); process.exit( 2 ); }
