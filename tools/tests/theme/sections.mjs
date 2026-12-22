// Checks section types in a browser (pages from sections-seed.php).
//
//   node sections.mjs <base url> <urls.json> <screenshot dir> [--only=stats,quotes] [--shots]
//
// Every page: no overflow at 320 – 1920 px, targets of at least 44 px, contrast of every text in light and dark,
// one H1 and no skipped level (the inside of a form belongs to Flux Forms and is not checked), alt on every picture, unique ids, no layout shift, no script error, no request to
// another host before a click. Arabic pages are turned right-to-left. axe-core is used when NODE_PATH has it.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire( join( process.env.NODE_PATH || process.cwd(), 'x.js' ) );
const { chromium } = require( 'playwright' );
let axe = '';
try { axe = readFileSync( require.resolve( 'axe-core/axe.min.js' ), 'utf8' ); } catch ( e ) {}

const [ base, file, out ] = process.argv.slice( 2 ).filter( ( a ) => ! a.startsWith( '--' ) );
const flag = ( n ) => ( process.argv.find( ( a ) => a === '--' + n || a.startsWith( '--' + n + '=' ) ) || '' ).split( '=' )[ 1 ] ?? process.argv.includes( '--' + n );
const only = flag( 'only' ) ? String( flag( 'only' ) ).split( ',' ) : null;
const urls = Object.entries( JSON.parse( readFileSync( file, 'utf8' ) ) ).filter( ( [ n ] ) => ! only || only.includes( n.split( '/' )[ 0 ] ) );
mkdirSync( out, { recursive: true } );

// In the page. Elements in a box that scrolls sideways may be wider than the screen.
const layout = () => {
	const bad = [], w = document.documentElement.clientWidth;
	const name = ( e ) => e.tagName.toLowerCase() + ( typeof e.className === 'string' && e.className ? '.' + e.className.trim().split( /\s+/ ).slice( 0, 2 ).join( '.' ) : '' );
	if ( document.documentElement.scrollWidth > w ) bad.push( `page is ${ document.documentElement.scrollWidth - w } px too wide` );
	const inScroller = ( e ) => { for ( ; e && e !== document.body; e = e.parentElement ) if ( /auto|scroll|hidden|clip/.test( getComputedStyle( e ).overflowX ) ) return true; return false; };
	for ( const e of document.querySelectorAll( '.flx-s *' ) ) {
		if ( ! e.checkVisibility( { visibilityProperty: true } ) || e.closest( '.screen-reader-text' ) ) continue;
		const r = e.getBoundingClientRect();
		if ( r.width && ( r.right > w + 1 || r.left < -1 ) && ! inScroller( e ) ) bad.push( `${ name( e ) } reaches ${ Math.round( r.right ) } of ${ w }` );
		// Words that do not fit their own box.
		if ( e.scrollWidth > e.clientWidth + 1 && e.clientWidth && 'visible' === getComputedStyle( e ).overflowX && [ ...e.childNodes ].some( ( n ) => 3 === n.nodeType && n.data.trim() ) && 'inline' !== getComputedStyle( e ).display ) bad.push( `text of ${ name( e ) } is ${ e.scrollWidth - e.clientWidth } px too wide` );
	}
	return [ ...new Set( bad ) ].slice( 0, 6 );
};
const targets = () => [ ...document.querySelectorAll( '.flx-s :is(a,button,input,select,textarea,summary)' ) ].filter( ( e ) => e.checkVisibility( { visibilityProperty: true, opacityProperty: true } ) && 'hidden' !== e.type && ! e.closest( '.emsfb,[inert],.efb,.screen-reader-text,.wp-block-flx-credit,.flx-lang' ) ).map( ( e ) => {
	const text = e.parentElement.closest( 'p,li,td,dd,figcaption' );
	if ( 'A' === e.tagName && 'inline' === getComputedStyle( e ).display && text && text.textContent.trim().length > e.textContent.trim().length + 3 ) return ''; // A link in a sentence.
	const box = e.matches( '.flx-cover' ) ? e.closest( 'li,article,.flx-box' ) || e : e.closest( 'label' ) || e;
	const r = box.getBoundingClientRect();
	return r.height < 43.5 || r.width < 43.5 ? `${ e.tagName.toLowerCase() }.${ e.className } ${ Math.round( r.width ) }×${ Math.round( r.height ) } "${ ( e.textContent || e.ariaLabel || '' ).trim().slice( 0, 20 ) }"` : '';
} ).filter( Boolean ).slice( 0, 6 );
const contrast = () => {
	const c = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } );
	const rgba = ( s ) => { c.clearRect( 0, 0, 1, 1 ); c.fillStyle = s; c.fillRect( 0, 0, 1, 1 ); const d = c.getImageData( 0, 0, 1, 1 ).data; return [ d[ 0 ], d[ 1 ], d[ 2 ], d[ 3 ] / 255 ]; };
	const over = ( a, b ) => [ 0, 1, 2 ].map( ( i ) => a[ i ] * a[ 3 ] + b[ i ] * ( 1 - a[ 3 ] ) ).concat( 1 );
	const lum = ( p ) => p.slice( 0, 3 ).reduce( ( s, v, i ) => { v /= 255; return s + [ .2126, .7152, .0722 ][ i ] * ( v <= .04045 ? v / 12.92 : ( ( v + .055 ) / 1.055 ) ** 2.4 ); }, 0 );
	const bad = new Map();
	const walk = document.createTreeWalker( document.body, NodeFilter.SHOW_TEXT );
	while ( walk.nextNode() ) {
		const e = walk.currentNode.parentElement;
		if ( ! walk.currentNode.data.trim() || ! e.closest( '.flx-s' ) || e.closest( 'script,style,.screen-reader-text,.flx-over,.emsfb,.efb,[aria-hidden=true],.wp-block-flx-credit' ) || ! e.checkVisibility( { visibilityProperty: true, opacityProperty: true } ) ) continue;
		const stack = [];
		for ( let p = e; p; p = p.parentElement ) { const b = rgba( getComputedStyle( p ).backgroundColor ); if ( b[ 3 ] ) stack.push( b ); if ( b[ 3 ] > .99 ) break; }
		const bg = stack.reverse().reduce( ( a, b ) => over( b, a ), [ 255, 255, 255, 1 ] ), st = getComputedStyle( e ), fg = over( rgba( st.color ), bg );
		const [ x, y ] = [ lum( fg ), lum( bg ) ], r = ( Math.max( x, y ) + .05 ) / ( Math.min( x, y ) + .05 );
		if ( r < 4.48 ) bad.set( e.className + e.closest( '.flx-s' ).className, `${ r.toFixed( 2 ) } ${ e.tagName.toLowerCase() }.${ e.className } in ${ e.closest( '.flx-s' ).className.replace( /flx-s /, '' ) }` );
	}
	return [ ...bad.values() ].slice( 0, 6 );
};
const outline = () => {
	const bad = [], h = [ ...document.querySelectorAll( 'main :is(h1,h2,h3,h4,h5,h6)' ) ].filter( ( e ) => ! e.closest( '.efb' ) ).map( ( e ) => +e.tagName[ 1 ] );
	if ( document.querySelectorAll( 'h1' ).length !== 1 ) bad.push( document.querySelectorAll( 'h1' ).length + ' h1' );
	h.forEach( ( l, i ) => { if ( i && l > h[ i - 1 ] + 1 ) bad.push( `h${ h[ i - 1 ] } then h${ l }` ); } );
	document.querySelectorAll( '.flx-s img:not([alt])' ).forEach( () => bad.push( 'img without alt' ) );
	const ids = [ ...document.querySelectorAll( '[id]' ) ].map( ( e ) => e.id );
	ids.filter( ( x, i ) => ids.indexOf( x ) !== i && /^flx-/.test( x ) ).forEach( ( x ) => bad.push( 'id twice: ' + x ) );
	return [ ...new Set( bad ) ];
};

const browser = await chromium.launch( { executablePath: process.env.PW_CHROMIUM || undefined } );
let checks = 0;
const fails = [];
const say = ( page, what, list ) => { checks++; for ( const l of list ) fails.push( [ page, `${ what }: ${ l }` ] ); };
for ( const [ name, path ] of urls ) {
	const rtl = name.endsWith( '/ar' );
	const c = await browser.newContext( { viewport: { width: 1360, height: 900 }, locale: 'tr-TR' } );
	const away = [];
	await c.route( ( u ) => u.origin !== new URL( base ).origin, ( r ) => { away.push( new URL( r.request().url() ).host ); r.abort(); } );
	await c.addInitScript( ( ar ) => {
		try { localStorage.setItem( 'flx_cerez', 'zorunlu:' + ( ( window.flxConsent || {} ).rev || 1 ) ); } catch ( e ) {}
		window.__cls = 0;
		new PerformanceObserver( ( l ) => l.getEntries().forEach( ( e ) => { if ( ! e.hadRecentInput ) window.__cls += e.value; } ) ).observe( { type: 'layout-shift', buffered: true } );
		if ( ar ) new MutationObserver( () => { if ( document.documentElement && 'rtl' !== document.documentElement.dir ) document.documentElement.dir = 'rtl'; } ).observe( document, { childList: true, subtree: true } );
	}, rtl );
	const page = await c.newPage();
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	page.on( 'console', ( m ) => { if ( 'error' === m.type() && ! /ERR_FAILED|Failed to load resource/.test( m.text() ) ) errors.push( m.text().slice( 0, 160 ) ); } );
	await page.goto( base + path, { timeout: 90000 } );
	await page.waitForTimeout( 300 );
	await page.evaluate( async () => { for ( let y = 0; y < document.body.scrollHeight; y += 600 ) { scrollTo( 0, y ); await new Promise( ( r ) => setTimeout( r, 20 ) ); } scrollTo( 0, 0 ); document.querySelectorAll( 'img[loading=lazy]' ).forEach( ( i ) => { i.loading = 'eager'; } ); await Promise.all( [ ...document.images ].map( ( i ) => Promise.race( [ i.decode().catch( () => {} ), new Promise( ( r ) => setTimeout( r, 8000 ) ) ] ) ) ); } );
	const cls = await page.evaluate( () => window.__cls );
	say( name, 'layout shift', cls >= 0.02 ? [ cls.toFixed( 3 ) ] : [] );
	await page.evaluate( () => document.getElementById( 'flx-cookie' )?.remove() );
	await page.addStyleTag( { content: '*,*::before,*::after{transition:none!important;animation:none!important}' } );
	say( name, 'request to another host', [ ...new Set( away ) ] );
	say( name, 'outline', await page.evaluate( outline ) );
	for ( const scheme of [ 'light', 'dark' ] ) {
		await page.emulateMedia( { colorScheme: scheme } );
		await page.waitForTimeout( 80 );
		say( name, 'contrast, ' + scheme, await page.evaluate( contrast ) );
		if ( flag( 'shots' ) && ( 'light' === scheme || name.endsWith( '/sample' ) ) ) await page.screenshot( { path: join( out, `${ name.replace( '/', '-' ) }.1360.${ scheme }.png` ), fullPage: true, animations: 'disabled' } );
	}
	await page.emulateMedia( { colorScheme: 'light' } );
	if ( axe ) {
		await page.evaluate( axe );
		say( name, 'axe', await page.evaluate( async () => ( await window.axe.run( '.flx-s', { rules: { 'color-contrast': { enabled: false } }, runOnly: [ 'wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa' ] } ) ).violations.map( ( v ) => v.id + ' ' + v.nodes[ 0 ].html.slice( 0, 120 ) ) ) );
	}
	for ( const w of [ 320, 390, 768, 1024, 1360, 1920 ] ) {
		await page.setViewportSize( { width: w, height: 900 } );
		await page.waitForTimeout( 60 );
		say( name, w + ' px', await page.evaluate( layout ) );
		if ( 390 === w ) {
			say( name, 'target', await page.evaluate( targets ) );
			if ( flag( 'shots' ) ) await page.screenshot( { path: join( out, `${ name.replace( '/', '-' ) }.390.light.png` ), fullPage: true, animations: 'disabled' } );
		}
	}
	say( name, 'script error', [ ...new Set( errors ) ] );
	await c.close();
}
await browser.close();
// The same problem on many pages (header, footer) is one line.
const lines = new Map();
for ( const [ page, what ] of fails ) lines.set( what, [ ...( lines.get( what ) || [] ), page ] );
writeFileSync( join( out, 'sections.json' ), JSON.stringify( Object.fromEntries( lines ), null, 1 ) );
[ ...lines ].slice( 0, 100 ).forEach( ( [ what, on ] ) => console.log( 'FAIL ', what, '  @', on.length > 3 ? on.length + ' pages' : on.join( ', ' ) ) );
console.log( `${ urls.length } pages, ${ checks } checks, ${ lines.size } problems` );
process.exitCode = fails.length ? 1 : 0;
