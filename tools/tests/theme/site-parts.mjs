// Header, footer and the section types with a script, used as a visitor would.
//
//   node site-parts.mjs <base url> <screenshot dir>       (test site with tools/tests/sections/showcase.php; KIT_WP = wp-cli, SITE = its path)
//
// For every header pattern: phone menu (opens, close button at the thumb, focus stays inside, submenu, Escape, focus goes
// back), desktop submenu by keyboard, sticky header without a jump, no overflow at 320 – 1920 px, one H1. Then the
// gallery, the quotes and the row of logos.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire( join( process.env.NODE_PATH || process.cwd(), 'x.js' ) )( 'playwright' );
const [ base, out ] = process.argv.slice( 2 );
mkdirSync( out, { recursive: true } );
const here = dirname( fileURLToPath( import.meta.url ) );
const browser = await chromium.launch( { executablePath: process.env.PW_CHROMIUM || undefined } );
let bad = 0, n = 0;
const ok = ( name, good, more = '' ) => { n++; if ( ! good ) bad++; console.log( ( good ? 'ok    ' : 'FAIL  ' ) + name + ( good || '' === more ? '' : ': ' + more ) ); };
const open = async ( path, w, h, more = {} ) => {
	const c = await browser.newContext( { viewport: { width: w, height: h }, ...more } );
	await c.addInitScript( () => {
		try { localStorage.setItem( 'flx_cerez', 'zorunlu:' + ( ( window.flxConsent || {} ).rev || 1 ) ); } catch ( e ) {}
		window.__cls = 0;
		new PerformanceObserver( ( l ) => l.getEntries().forEach( ( e ) => { if ( ! e.hadRecentInput ) window.__cls += e.value; } ) ).observe( { type: 'layout-shift', buffered: true } );
	} );
	const p = await c.newPage();
	p.errors = [];
	p.on( 'pageerror', ( e ) => p.errors.push( e.message ) );
	await p.goto( base + path, { timeout: 90000 } );
	await p.waitForTimeout( 400 );
	await p.evaluate( () => document.getElementById( 'flx-cookie' )?.remove() );
	return p;
};
// Words of the header that cannot be read on the ground below them (4.5:1). On a picture the ground is unknown: left out.
const faint = ( p, where ) => p.evaluate( ( sel ) => {
	const rgb = ( c ) => ( c.match( /[\d.]+/g ) || [] ).map( Number ), lum = ( c ) => c.slice( 0, 3 ).map( ( v ) => ( ( v /= 255 ) <= 0.03928 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4 ) ).reduce( ( s, v, i ) => s + v * [ 0.2126, 0.7152, 0.0722 ][ i ], 0 );
	return [ ...document.querySelectorAll( sel ) ].filter( ( e ) => e.checkVisibility( { visibilityProperty: true, opacityProperty: true } ) && e.offsetWidth > 1 && ! e.children.length && e.textContent.trim() ).map( ( e ) => {
		let g = e, bg = [];
		while ( g && ( bg = rgb( getComputedStyle( g ).backgroundColor ), 0 === ( bg[ 3 ] ?? 1 ) ) ) { if ( g.matches( '.flx-look-clear' ) ) return null; g = g.parentElement; }
		if ( ! g ) return null;
		const [ a, b ] = [ lum( rgb( getComputedStyle( e ).color ) ), lum( bg ) ].sort( ( x, y ) => y - x ), r = ( a + 0.05 ) / ( b + 0.05 );
		return r < 4.5 ? `${ e.textContent.trim().slice( 0, 20 ) } ${ r.toFixed( 2 ) }` : null;
	} ).filter( Boolean );
}, where );
const active = ( p ) => p.evaluate( () => { const e = document.activeElement; return { menu: !! e.closest( '.is-menu-open' ), open: e.matches( '[class$=container-open]' ), cls: e.className, text: ( e.ariaLabel || e.textContent ).trim().slice( 0, 30 ) }; } );

for ( const [ header, footer, tone ] of [ [ '-', '-' ], [ 'header-classic', 'footer-columns' ], [ 'header-center', 'footer-simple' ], [ 'header-rows', 'footer-wide' ], [ 'header-clear', 'footer-columns' ], [ 'header-classic', 'footer-columns', 'dark' ], [ 'header-center', 'footer-simple', 'primary' ] ] ) {
	execFileSync( process.env.KIT_WP || 'wp', [ 'eval-file', join( here, 'site-parts.php' ), header, footer, ...( tone ? [ tone ] : [] ), '--path=' + process.env.SITE ], { stdio: [ 'ignore', 'ignore', 'inherit' ] } );
	const t = header === '-' ? 'own header' : header + ( tone ? ' ' + tone : '' ), own = header === '-';
	const path = '/sections-home/';

	// Phone.
	let p = await open( path, 390, 844, { hasTouch: true, isMobile: true } );
	await p.screenshot( { path: join( out, `${ t }.390.png` ) } );
	const button = p.locator( '.flx-mainnav [class$=container-open]' ).first();
	await button.focus();
	await p.keyboard.press( 'Enter' );
	await p.waitForTimeout( 500 );
	await p.screenshot( { path: join( out, `${ t }.390.menu.png` ) } );
	ok( `${ t }: the menu opens and takes the focus`, ( await active( p ) ).menu, JSON.stringify( await active( p ) ) );
	if ( ! own ) {
		const box = await p.locator( '.is-menu-open [class$=container-close]' ).first().boundingBox();
		ok( `${ t }: the close button is at the thumb`, box && box.y > 844 / 2 && box.width >= 44 && box.height >= 44, JSON.stringify( box ) );
	}
	let inside = true;
	for ( let i = 0; i < 24; i++ ) { await p.keyboard.press( 'Tab' ); inside &&= ( await active( p ) ).menu; }
	ok( `${ t }: Tab stays in the menu`, inside );
	const small = await p.evaluate( () => [ ...document.querySelectorAll( '.is-menu-open a,.is-menu-open button' ) ].filter( ( e ) => e.checkVisibility() && ! e.closest( '.screen-reader-text' ) ).filter( ( e ) => e.getBoundingClientRect().height < 43.5 ).map( ( e ) => e.className + ' ' + Math.round( e.getBoundingClientRect().height ) ) );
	ok( `${ t }: links of the menu are 44 px high`, own || ! small.length, small.join( ', ' ) );
	const parent = p.locator( '.is-menu-open .has-child > a' ).first(); // The first tap on it opens, the second one follows it.
	const child = p.locator( '.is-menu-open .wp-block-navigation__submenu-container a' ).first();
	if ( await child.count() ) {
		if ( ! await child.isVisible() ) { await parent.focus(); await p.keyboard.press( 'Enter' ); await p.waitForTimeout( 400 ); }
		ok( `${ t }: a submenu can be opened in the menu`, await child.isVisible() );
		await p.screenshot( { path: join( out, `${ t }.390.submenu.png` ) } );
	}
	const pale = await faint( p, '.is-menu-open *' );
	ok( `${ t }: the open menu can be read`, ! pale.length, pale.join( ', ' ) );
	await p.locator( '.is-menu-open [class$=container-close]' ).first().focus();
	await p.keyboard.press( 'Escape' );
	await p.waitForTimeout( 300 );
	ok( `${ t }: Escape closes, the focus goes back`, ( await active( p ) ).open && ! ( await p.locator( '.is-menu-open' ).count() ), JSON.stringify( await active( p ) ) );
	ok( `${ t }: no script error on a phone`, ! p.errors.length, p.errors.join( '; ' ) );
	await p.context().close();

	// Desktop.
	p = await open( path, 1360, 800 );
	await p.screenshot( { path: join( out, `${ t }.1360.png` ) } );
	let pale2 = await faint( p, '.flx-header *' );
	const more = p.locator( '.flx-mainnav .wp-block-navigation-submenu__toggle' ).first();
	if ( await more.count() ) {
		await more.focus();
		await p.keyboard.press( 'Enter' );
		await p.waitForTimeout( 400 );
		const seen = await p.locator( '.flx-mainnav .wp-block-navigation__submenu-container a' ).first().isVisible();
		await p.screenshot( { path: join( out, `${ t }.1360.submenu.png` ) } );
		pale2 = pale2.concat( await faint( p, '.flx-header .wp-block-navigation__submenu-container *' ) );
		ok( `${ t }: a submenu opens with the keyboard`, seen && 'true' === await more.getAttribute( 'aria-expanded' ) );
		await p.keyboard.press( 'Escape' );
	}
	ok( `${ t }: the header can be read`, ! pale2.length, pale2.join( ', ' ) );
	ok( `${ t }: one H1`, 1 === await p.locator( 'h1' ).count() );
	const tops = [];
	for ( const y of [ 0, 4, 20, 60, 120, 400, 900, 120, 0 ] ) {
		await p.evaluate( ( v ) => scrollTo( { top: v, behavior: 'instant' } ), y );
		await p.waitForTimeout( 70 );
		tops.push( await p.evaluate( () => { const h = document.querySelector( '.flx-header' ).getBoundingClientRect(), m = document.querySelector( 'main' ).getBoundingClientRect(); return [ Math.round( scrollY ), Math.round( h.top ), Math.round( h.height ), Math.round( m.top + scrollY ) ]; } ) );
	}
	const first = tops[ 0 ];
	ok( `${ t }: the header sticks, keeps its height and moves nothing`, tops.every( ( [ y, top, height, main ] ) => height === first[ 2 ] && main === first[ 3 ] && Math.abs( top - Math.max( 0, first[ 1 ] - y ) ) <= 1 ), JSON.stringify( tops ) );
	ok( `${ t }: layout shift ${ ( await p.evaluate( () => window.__cls ) ).toFixed( 4 ) }`, await p.evaluate( () => window.__cls < 0.02 ) );
	const wide = [];
	for ( const w of [ 320, 390, 600, 768, 1024, 1079, 1080, 1360, 1920 ] ) {
		await p.setViewportSize( { width: w, height: 800 } );
		await p.waitForTimeout( 80 );
		const r = await p.evaluate( () => {
			const over = document.documentElement.scrollWidth - innerWidth, row = [ ...document.querySelectorAll( '.flx-header .flx-logo,.flx-header .flx-mainnav,.flx-header .wp-block-group > *' ) ].filter( ( e ) => e.checkVisibility() && e.offsetWidth ).map( ( e ) => e.getBoundingClientRect() );
			let hit = 0;
			row.forEach( ( a, i ) => row.slice( i + 1 ).forEach( ( b ) => { const x = Math.min( a.right, b.right ) - Math.max( a.left, b.left ), y = Math.min( a.bottom, b.bottom ) - Math.max( a.top, b.top ); if ( x > 1 && y > 1 && ! ( a.left <= b.left && a.right >= b.right ) && ! ( b.left <= a.left && b.right >= a.right ) ) hit++; } ) );
			return [ over, hit ];
		} );
		if ( r[ 0 ] > 0 || r[ 1 ] ) wide.push( `${ w } px: ${ r[ 0 ] } too wide, ${ r[ 1 ] } on top of each other` );
	}
	ok( `${ t }: fits from 320 to 1920 px`, ! wide.length, wide.join( '; ' ) );
	await p.setViewportSize( { width: 1360, height: 800 } );
	await p.evaluate( () => scrollTo( { top: 1e6, behavior: 'instant' } ) );
	await p.waitForTimeout( 300 );
	await p.screenshot( { path: join( out, `${ t }.1360.end.png` ) } );
	ok( `${ t }: no script error`, ! p.errors.length, p.errors.join( '; ' ) );
	await p.context().close();
}

// Gallery.
let p = await open( '/sections-gallery/', 1360, 900 );
const link = p.locator( '[data-flx-large]' ).nth( 1 );
await link.focus();
await p.keyboard.press( 'Enter' );
await p.waitForTimeout( 400 );
const shown = () => p.evaluate( () => { const d = document.querySelector( 'dialog[open]' ); return d && { src: d.querySelector( 'img' ).src, alt: d.querySelector( 'img' ).alt, inside: d.contains( document.activeElement ) }; } );
const one = await shown();
ok( 'gallery: a picture opens in large, with its alt text and the focus', one && one.alt && one.inside, JSON.stringify( one ) );
await p.screenshot( { path: join( out, 'gallery.large.png' ) } );
await p.keyboard.press( 'ArrowRight' );
ok( 'gallery: the arrow key shows the next one', ( await shown() ).src !== one.src );
await p.keyboard.press( 'ArrowLeft' );
await p.keyboard.press( 'Escape' );
ok( 'gallery: Escape closes, the focus goes back to the picture', ! ( await shown() ) && await link.evaluate( ( e ) => e === document.activeElement ) );
ok( 'gallery: no script error', ! p.errors.length, p.errors.join( '; ' ) );
await p.context().close();

// Quotes.
p = await open( '/sections-quotes/', 390, 844 );
const nav = p.locator( '.flx-qt__nav' ).first(), at = () => nav.locator( 'b' ).textContent();
await nav.locator( '[data-go="1"]' ).click();
await p.waitForTimeout( 1200 );
ok( 'quotes: next', '2' === await at(), await at() );
await nav.locator( '[data-go="-1"]' ).click();
await p.waitForTimeout( 1200 );
await nav.locator( '[data-go="-1"]' ).click();
await p.waitForTimeout( 1500 );
ok( 'quotes: before the first comes the last', '1' !== await at(), await at() );
await p.context().close();

// Logos.
for ( const calm of [ false, true ] ) {
	p = await open( '/sections-logos/', 390, 844, { reducedMotion: calm ? 'reduce' : 'no-preference' } );
	const x = () => p.evaluate( () => document.querySelector( '.flx-logos__view ul' ).getBoundingClientRect().left );
	await p.mouse.move( 2, 2 );
	const a = await x();
	await p.waitForTimeout( 500 );
	const b = await x();
	ok( calm ? 'logos: still when less motion is wanted' : 'logos: the row moves', calm === ( a === b ), a + ' → ' + b );
	if ( ! calm ) {
		await p.locator( '.flx-logos__stop input' ).check();
		await p.mouse.move( 2, 2 );
		await p.locator( 'body' ).evaluate( () => document.activeElement.blur() );
		await p.waitForTimeout( 200 );
		const c = await x();
		await p.waitForTimeout( 400 );
		ok( 'logos: "Stop the movement" stops it', c === await x() );
	}
	await p.context().close();
}
execFileSync( process.env.KIT_WP || 'wp', [ 'eval-file', join( here, 'site-parts.php' ), '-', '-', '--path=' + process.env.SITE ], { stdio: [ 'ignore', 'ignore', 'inherit' ] } ); // The theme's own parts again.
await browser.close();
console.log( `${ n - bad } of ${ n } passed` );
process.exitCode = bad ? 1 : 0;
